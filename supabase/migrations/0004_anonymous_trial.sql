-- ============================================================================
-- Qroom — 0004_anonymous_trial.sql
-- "Try first, sign in to save": visitors get a Supabase anonymous session,
-- upload one appliance and see the AI labels + QR preview without an account.
-- Signing in (Google link or email) is required to approve, save and download.
--  * Anonymous users get NO signup credits; the bonus is granted when the user
--    becomes permanent (is_anonymous true -> false).
--  * One free trial analysis per anonymous user, capped per IP per day and
--    globally per day (claim_trial_analysis).
--  * The trial appliance costs 1 credit when it is approved after sign-in, so a
--    free account still gets exactly 2 appliances (charge_trial_appliance).
--  * adopt_anonymous_data moves a trial into an existing account when the
--    visitor signs in to an account that already exists.
-- ============================================================================

-- 1) Signup bonus only for permanent users ----------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, email, full_name, avatar_url)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  if not coalesce(new.is_anonymous, false) then
    perform public.grant_credits(new.id, 2, 'grant', 'signup', new.id::text, 'signup_bonus:' || new.id::text);
  end if;
  return new;
end $$;

create or replace function public.handle_user_converted()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(old.is_anonymous, false) and not coalesce(new.is_anonymous, false) then
    update public.profiles
       set email = coalesce(new.email, email),
           full_name = coalesce(new.raw_user_meta_data->>'full_name', full_name),
           avatar_url = coalesce(new.raw_user_meta_data->>'avatar_url', avatar_url)
     where id = new.id;
    perform public.grant_credits(new.id, 2, 'grant', 'signup', new.id::text, 'signup_bonus:' || new.id::text);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_converted on auth.users;
create trigger on_auth_user_converted after update of is_anonymous on auth.users
  for each row execute function public.handle_user_converted();

-- 2) Trial analysis limits ----------------------------------------------------
create unique index if not exists trial_claims_user_kind_idx on public.trial_claims(user_id, kind);
create index if not exists trial_claims_kind_time_idx on public.trial_claims(kind, created_at);
create index if not exists trial_claims_ip_time_idx on public.trial_claims(ip_hash, created_at);

-- Returns 'ok', 'already_used', 'ip_limit' or 'global_limit'. Records the claim on 'ok'.
create or replace function public.claim_trial_analysis(p_user uuid, p_ip_hash text, p_ip_daily_max int, p_global_daily_max int)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('claim_trial_analysis'));
  if exists (select 1 from public.trial_claims where user_id = p_user and kind = 'anon_analysis') then
    return 'already_used';
  end if;
  if (select count(*) from public.trial_claims
       where kind = 'anon_analysis' and ip_hash = p_ip_hash and created_at > now() - interval '1 day') >= p_ip_daily_max then
    return 'ip_limit';
  end if;
  if (select count(*) from public.trial_claims
       where kind = 'anon_analysis' and created_at > now() - interval '1 day') >= p_global_daily_max then
    return 'global_limit';
  end if;
  insert into public.trial_claims(user_id, kind, ip_hash) values (p_user, 'anon_analysis', p_ip_hash);
  return 'ok';
end $$;

-- 3) Trial appliance is charged 1 credit at approval -------------------------
alter table public.appliances add column if not exists is_trial boolean not null default false;

-- Returns false when the balance is too low (show the paywall). Idempotent per appliance.
create or replace function public.charge_trial_appliance(p_user uuid, p_appliance uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_balance int; v_key text := 'trial_charge:' || p_appliance::text;
begin
  if exists (select 1 from public.credit_ledger where idempotency_key = v_key) then return true; end if;
  select balance into v_balance from public.credit_wallets where user_id = p_user for update;
  if v_balance is null or v_balance < 1 then return false; end if;
  update public.credit_wallets
     set balance = balance - 1, lifetime_used = lifetime_used + 1, updated_at = now()
   where user_id = p_user;
  insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, idempotency_key, balance_after)
  values (p_user, -1, 'usage', 'appliance', p_appliance::text, v_key, v_balance - 1);
  return true;
end $$;

-- 4) Move a trial into an existing account -----------------------------------
-- Called by the server after the visitor signs in to an account that already exists.
-- p_anon must still be anonymous; its rows move to p_user and the anonymous user is deleted.
-- Storage object paths keep the anonymous id prefix; the app reads them with the service role.
create or replace function public.adopt_anonymous_data(p_anon uuid, p_user uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare v_moved int;
begin
  if p_anon = p_user then return 0; end if;
  if not exists (select 1 from auth.users where id = p_anon and is_anonymous) then
    raise exception 'source user is not anonymous';
  end if;
  update public.properties set user_id = p_user where user_id = p_anon;
  get diagnostics v_moved = row_count;
  update public.guide_sections set user_id = p_user where user_id = p_anon;
  update public.section_translations set user_id = p_user where user_id = p_anon;
  update public.appliances set user_id = p_user where user_id = p_anon;
  update public.appliance_labels set user_id = p_user where user_id = p_anon;
  update public.qr_codes set user_id = p_user where user_id = p_anon;
  update public.print_exports set user_id = p_user where user_id = p_anon;
  update public.booking_access set user_id = p_user where user_id = p_anon;
  update public.jobs set user_id = p_user where user_id = p_anon;
  -- keep the trial claim so the same visitor cannot start another free analysis
  update public.trial_claims set user_id = p_user
   where user_id = p_anon
     and not exists (select 1 from public.trial_claims t where t.user_id = p_user and t.kind = trial_claims.kind);
  delete from auth.users where id = p_anon;
  return v_moved;
end $$;

revoke all on function public.claim_trial_analysis(uuid,text,int,int) from public, anon, authenticated;
revoke all on function public.charge_trial_appliance(uuid,uuid) from public, anon, authenticated;
revoke all on function public.adopt_anonymous_data(uuid,uuid) from public, anon, authenticated;
grant execute on function public.claim_trial_analysis(uuid,text,int,int) to service_role;
grant execute on function public.charge_trial_appliance(uuid,uuid) to service_role;
grant execute on function public.adopt_anonymous_data(uuid,uuid) to service_role;
