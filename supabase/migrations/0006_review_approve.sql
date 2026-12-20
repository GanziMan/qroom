-- ============================================================================
-- Qroom — 0006_review_approve.sql
-- Host review and approval of an analysed appliance.
--  * save_appliance_review: replace labels/steps/name in one transaction (idx 1..N).
--  * approve_appliance: charge (finalize the reserved credit, or 1 credit for the
--    trial appliance), issue the appliance QR once, publish. Re-approving an
--    approved appliance only refreshes the pin image: no second charge, same QR.
-- ============================================================================

create or replace function public.save_appliance_review(
  p_user uuid, p_appliance uuid, p_name text, p_labels jsonb, p_steps jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare a public.appliances%rowtype;
begin
  select * into a from public.appliances where id = p_appliance and user_id = p_user for update;
  if not found then return 'not_found'; end if;
  if a.status not in ('needs_review', 'ready') then return 'not_ready'; end if;

  delete from public.appliance_labels where appliance_id = p_appliance;
  insert into public.appliance_labels(appliance_id, user_id, idx, photo_index, text_original, legible, kind, box, shape,
                                      function_en, action_en, risk, confidence, is_verified, is_host_added)
  select p_appliance, p_user, l.ord::int, (l.v->>'photo_index')::int, nullif(l.v->>'text_original', ''),
         coalesce(nullif(l.v->>'text_original', '') is not null, false),
         l.v->>'kind', l.v->'box', coalesce(l.v->>'shape', 'rect'), l.v->>'function_en', l.v->>'action_en',
         l.v->>'risk', (l.v->>'confidence')::numeric, coalesce((l.v->>'is_verified')::boolean, false),
         coalesce((l.v->>'is_host_added')::boolean, false)
    from jsonb_array_elements(p_labels) with ordinality as l(v, ord);

  update public.appliances
     set name = coalesce(nullif(trim(p_name), ''), name),
         steps = coalesce(p_steps, steps),
         -- translations are made from the approved English; edits make them stale
         summary_i18n = jsonb_build_object('en', coalesce(summary_i18n->'en', '{}'::jsonb))
   where id = p_appliance;
  update public.appliance_labels set i18n = '{}'::jsonb where appliance_id = p_appliance;
  return 'ok';
end $$;

create or replace function public.approve_appliance(p_user uuid, p_appliance uuid, p_pins_path text)
returns table(result text, qr_code text) language plpgsql security definer set search_path = '' as $$
declare a public.appliances%rowtype; v_code text; v_n int; v_anon boolean;
begin
  select coalesce(is_anonymous, false) into v_anon from auth.users where id = p_user;
  if v_anon then return query select 'anonymous'::text, null::text; return; end if;
  select * into a from public.appliances where id = p_appliance and user_id = p_user for update;
  if not found then return query select 'not_found'::text, null::text; return; end if;
  if a.status not in ('needs_review', 'ready') then return query select 'not_ready'::text, null::text; return; end if;

  if a.status = 'needs_review' and a.approved_at is null then
    if a.is_trial then
      if not public.charge_trial_appliance(p_user, p_appliance) then
        return query select 'no_credits'::text, null::text; return;
      end if;
    else
      perform public.finalize_credits(p_user, 1, 'appliance', p_appliance::text,
                                      'finalize:appliance:' || p_appliance || ':' || a.analysis_attempt);
    end if;
  end if;

  select q.code into v_code from public.qr_codes q
   where q.appliance_id = p_appliance and q.kind = 'appliance' and q.is_active
   order by q.created_at desc limit 1;
  if v_code is null then
    select count(*) + 1 into v_n from public.qr_codes where property_id = a.property_id and kind = 'appliance';
    insert into public.qr_codes(user_id, property_id, appliance_id, kind, label)
    values (p_user, a.property_id, p_appliance, 'appliance', 'A' || v_n)
    returning code into v_code;
  end if;

  update public.appliances
     set status = 'ready', pins_path = p_pins_path, qr_code = v_code,
         approved_at = coalesce(approved_at, now())
   where id = p_appliance;
  update public.appliance_labels set is_verified = true where appliance_id = p_appliance;
  return query select 'ok'::text, v_code;
end $$;

revoke all on function public.save_appliance_review(uuid,uuid,text,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.approve_appliance(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.save_appliance_review(uuid,uuid,text,jsonb,jsonb) to service_role;
grant execute on function public.approve_appliance(uuid,uuid,text) to service_role;
