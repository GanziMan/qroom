-- ============================================================================
-- StayLabel — 0001_core.sql
-- Based on PRD v1.0 §5 (2026-12-20) with these fixes (see DECISIONS.md):
--  * RLS enabled on jobs, webhook_events, trial_claims, rate_limits (service role only)
--  * credit RPCs take explicit ref args; reserve/refund/finalize use distinct idempotency keys
--  * finalize_credits is idempotent and writes a 'usage' ledger row
--  * signup bonus granted inside handle_new_user (one path, idempotent)
--  * jobs carry token/cost accounting; hit_rate_limit RPC replaces Upstash Redis
-- ============================================================================

-- 0) 유틸 -------------------------------------------------------------------
create or replace function public.random_code(p_len int default 7)
returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnopqrstuvwxyz',
                            (floor(random()*56))::int + 1, 1), '')
  from generate_series(1, p_len)
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- 1) 공통: 프로필 ------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  locale text default 'en',
  plan text not null default 'free'
    check (plan in ('free','pro_1','pro_3','lifetime_1','lifetime_3')),
  plan_expires_at timestamptz,          -- 구독: 다음 갱신/만료 시각. 평생권·무료는 null
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select using (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id);
-- plan·plan_expires_at 은 서버(웹훅)만 바꿀 수 있게 컬럼 권한을 제한한다 (클라이언트의 plan 조작 방지)
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, locale, marketing_opt_in) on public.profiles to authenticated;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();


-- 2) 공통: 크레딧 지갑·원장 -------------------------------------------------
create table public.credit_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance int not null default 0 check (balance >= -1000),
  reserved int not null default 0,
  lifetime_granted int not null default 0,
  lifetime_used int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.credit_wallets enable row level security;
create policy "own wallet read" on public.credit_wallets for select using (auth.uid() = user_id);
-- 쓰기는 service_role(RPC)만

create table public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta int not null,
  reason text not null check (reason in ('purchase','subscription','grant','usage','reserve','refund','revoke','expire','adjust')),
  ref_type text,                       -- 'order' | 'subscription' | 'appliance' | 'signup'
  ref_id text,
  idempotency_key text unique,
  balance_after int,
  created_at timestamptz not null default now()
);
create index credit_ledger_user_idx on public.credit_ledger(user_id, created_at desc);
alter table public.credit_ledger enable row level security;
create policy "own ledger read" on public.credit_ledger for select using (auth.uid() = user_id);

-- 3) 공통: 결제·구독·웹훅 ---------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'polar',
  provider_order_id text unique,
  provider_subscription_id text,
  provider_customer_id text,
  product_id text,
  product_key text,                    -- 'pro_1_m' | 'lifetime_1' ...
  product_type text check (product_type in ('one_time','subscription')),
  amount_cents int,
  currency text default 'usd',
  status text not null default 'paid' check (status in ('paid','refunded','partially_refunded','failed')),
  credits_granted int not null default 0,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  refunded_at timestamptz
);
create index payments_user_idx on public.payments(user_id, created_at desc);
alter table public.payments enable row level security;
create policy "own payments read" on public.payments for select using (auth.uid() = user_id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text default 'polar',
  provider_subscription_id text unique,
  product_id text,
  product_key text,                    -- 'pro_1_m' | 'pro_1_y' | 'pro_3_m' | 'pro_3_y'
  status text check (status in ('active','past_due','canceled','revoked')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean default false,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
create policy "own subscriptions read" on public.subscriptions for select using (auth.uid() = user_id);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text,
  payload jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(provider, event_id)
);

-- 4) 공통: 잡 큐 -------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  property_id uuid,
  appliance_id uuid,
  type text not null check (type in ('draft_guide','analyze_appliance','translate_appliance','translate_property')),
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed')),
  attempts int not null default 0,
  max_attempts int not null default 2,
  payload jsonb not null default '{}',
  error text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(10,5) not null default 0,
  scheduled_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index jobs_queue_idx on public.jobs(status, scheduled_at) where status = 'queued';

alter table public.jobs enable row level security;            -- service role only
alter table public.webhook_events enable row level security;  -- service role only
create index jobs_running_idx on public.jobs(status, started_at) where status = 'running';

-- 10) 남용 방지 --------------------------------------------------------------
create table public.trial_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null default 'signup_bonus',
  ip_hash text,
  created_at timestamptz not null default now()
);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count int not null default 0
);
alter table public.trial_claims enable row level security;    -- service role only
alter table public.rate_limits enable row level security;     -- service role only

-- 11) Credit RPCs (security definer, service_role only) ----------------------
-- Idempotency keys are namespaced by action, e.g.
--   reserve:appliance:{aid}:{attempt}  refund:appliance:{aid}:{attempt}  finalize:appliance:{aid}:{attempt}
--   order:{orderId}  sub:{subscriptionId}:{periodStart}  refund:order:{orderId}  signup_bonus:{userId}

create or replace function public.grant_credits(p_user uuid, p_amount int, p_reason text, p_ref_type text, p_ref_id text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_balance int;
begin
  if exists (select 1 from public.credit_ledger where idempotency_key = p_key) then return; end if;
  insert into public.credit_wallets(user_id, balance, lifetime_granted)
  values (p_user, p_amount, p_amount)
  on conflict (user_id) do update
    set balance = public.credit_wallets.balance + p_amount,
        lifetime_granted = public.credit_wallets.lifetime_granted + p_amount,
        updated_at = now()
  returning balance into v_balance;
  insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, idempotency_key, balance_after)
  values (p_user, p_amount, p_reason, p_ref_type, p_ref_id, p_key, v_balance);
end $$;

create or replace function public.reserve_credits(p_user uuid, p_amount int, p_ref_type text, p_ref_id text, p_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_balance int;
begin
  if exists (select 1 from public.credit_ledger where idempotency_key = p_key) then return true; end if;
  select balance into v_balance from public.credit_wallets where user_id = p_user for update;
  if v_balance is null or v_balance < p_amount then return false; end if;
  update public.credit_wallets
     set balance = balance - p_amount, reserved = reserved + p_amount,
         lifetime_used = lifetime_used + p_amount, updated_at = now()
   where user_id = p_user;
  insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, idempotency_key, balance_after)
  values (p_user, -p_amount, 'reserve', p_ref_type, p_ref_id, p_key, v_balance - p_amount);
  return true;
end $$;

create or replace function public.finalize_credits(p_user uuid, p_amount int, p_ref_type text, p_ref_id text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_balance int;
begin
  if exists (select 1 from public.credit_ledger where idempotency_key = p_key) then return; end if;
  update public.credit_wallets
     set reserved = greatest(reserved - p_amount, 0), updated_at = now()
   where user_id = p_user
  returning balance into v_balance;
  insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, idempotency_key, balance_after)
  values (p_user, 0, 'usage', p_ref_type, p_ref_id, p_key, v_balance);
end $$;

create or replace function public.refund_credits(p_user uuid, p_amount int, p_ref_type text, p_ref_id text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_reserved int; v_balance int; v_refund int;
begin
  if exists (select 1 from public.credit_ledger where idempotency_key = p_key) then return; end if;
  select reserved into v_reserved from public.credit_wallets where user_id = p_user for update;
  if v_reserved is null then return; end if;
  v_refund := least(p_amount, greatest(v_reserved, 0));
  update public.credit_wallets
     set balance = balance + v_refund, reserved = reserved - v_refund,
         lifetime_used = greatest(lifetime_used - v_refund, 0), updated_at = now()
   where user_id = p_user
   returning balance into v_balance;
  insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, idempotency_key, balance_after)
  values (p_user, v_refund, 'refund', p_ref_type, p_ref_id, p_key, v_balance);
end $$;

create or replace function public.revoke_credits(p_user uuid, p_amount int, p_ref_type text, p_ref_id text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_balance int;
begin
  if exists (select 1 from public.credit_ledger where idempotency_key = p_key) then return; end if;
  insert into public.credit_wallets(user_id, balance, lifetime_granted)
  values (p_user, -p_amount, 0)
  on conflict (user_id) do update
    set balance = public.credit_wallets.balance - p_amount, updated_at = now()
  returning balance into v_balance;
  insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, idempotency_key, balance_after)
  values (p_user, -p_amount, 'revoke', p_ref_type, p_ref_id, p_key, v_balance);
end $$;

-- Fixed-window rate limit. Returns true when the call is allowed.
create or replace function public.hit_rate_limit(p_key text, p_window_seconds int, p_max int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  insert into public.rate_limits(key, window_start, count) values (p_key, now(), 1)
  on conflict (key) do update
    set count = case when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
                     then 1 else public.rate_limits.count + 1 end,
        window_start = case when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
                     then now() else public.rate_limits.window_start end
  returning count into v_count;
  return v_count <= p_max;
end $$;

-- Signup: profile row + 2 bonus credits, both idempotent.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, email, full_name, avatar_url)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  perform public.grant_credits(new.id, 2, 'grant', 'signup', new.id::text, 'signup_bonus:' || new.id::text);
  return new;
end $$;

revoke all on function public.grant_credits(uuid,int,text,text,text,text) from public, anon, authenticated;
revoke all on function public.reserve_credits(uuid,int,text,text,text) from public, anon, authenticated;
revoke all on function public.finalize_credits(uuid,int,text,text,text) from public, anon, authenticated;
revoke all on function public.refund_credits(uuid,int,text,text,text) from public, anon, authenticated;
revoke all on function public.revoke_credits(uuid,int,text,text,text) from public, anon, authenticated;
revoke all on function public.hit_rate_limit(text,int,int) from public, anon, authenticated;
grant execute on function public.grant_credits(uuid,int,text,text,text,text) to service_role;
grant execute on function public.reserve_credits(uuid,int,text,text,text) to service_role;
grant execute on function public.finalize_credits(uuid,int,text,text,text) to service_role;
grant execute on function public.refund_credits(uuid,int,text,text,text) to service_role;
grant execute on function public.revoke_credits(uuid,int,text,text,text) to service_role;
grant execute on function public.hit_rate_limit(text,int,int) to service_role;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
