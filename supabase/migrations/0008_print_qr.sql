-- ============================================================================
-- Qroom — 0008_print_qr.sql
-- Guide QR for posters/Wi-Fi cards, and QR rotation (a leaked sticker can be retired).
-- ============================================================================

-- The property's guide QR (kind 'guide'), created on first use.
create or replace function public.ensure_guide_qr(p_user uuid, p_property uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not exists (select 1 from public.properties where id = p_property and user_id = p_user) then return null; end if;
  perform pg_advisory_xact_lock(hashtext('guide_qr:' || p_property));
  select code into v_code from public.qr_codes
   where property_id = p_property and kind = 'guide' and is_active order by created_at desc limit 1;
  if v_code is null then
    insert into public.qr_codes(user_id, property_id, kind, label) values (p_user, p_property, 'guide', 'Guide')
    returning code into v_code;
  end if;
  return v_code;
end $$;

-- Retire a code and issue a new one for the same target. Old stickers then show "This guide has moved".
create or replace function public.rotate_qr(p_user uuid, p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare q public.qr_codes%rowtype; v_new text;
begin
  select * into q from public.qr_codes where code = p_code and user_id = p_user and is_active for update;
  if not found then return null; end if;
  update public.qr_codes set is_active = false where id = q.id;
  insert into public.qr_codes(user_id, property_id, appliance_id, kind, label)
  values (q.user_id, q.property_id, q.appliance_id, q.kind, q.label)
  returning code into v_new;
  if q.appliance_id is not null then
    update public.appliances set qr_code = v_new where id = q.appliance_id;
  end if;
  return v_new;
end $$;

revoke all on function public.ensure_guide_qr(uuid,uuid) from public, anon, authenticated;
revoke all on function public.rotate_qr(uuid,text) from public, anon, authenticated;
grant execute on function public.ensure_guide_qr(uuid,uuid) to service_role;
grant execute on function public.rotate_qr(uuid,text) to service_role;
