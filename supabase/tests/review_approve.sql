-- save_appliance_review / approve_appliance (0006).
begin;
insert into auth.users(id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000d1', 'host2@example.com', false),
  ('00000000-0000-0000-0000-0000000000d2', null, true);
insert into public.properties(id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', 'P');
insert into public.appliances(id, property_id, user_id, name, photo_paths) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', '', '{p/0.jpg}'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', 'Trial one', '{p/1.jpg}');

do $$
declare
  host uuid := '00000000-0000-0000-0000-0000000000d1';
  a1 uuid := '00000000-0000-0000-0000-0000000000f1';
  a2 uuid := '00000000-0000-0000-0000-0000000000f2';
  r record; w public.credit_wallets%rowtype; code1 text;
  labels jsonb := '[{"photo_index":0,"text_original":"난방","kind":"button","box":{"x":1,"y":1,"w":20,"h":20},"function_en":"Heat","action_en":"On","risk":"safe","confidence":0.9},
                   {"photo_index":0,"text_original":"","kind":"led","box":{"x":50,"y":1,"w":15,"h":15},"function_en":"Light","action_en":"Status","risk":"danger","is_host_added":true}]';
begin
  -- not analysed yet
  assert public.save_appliance_review(host, a1, 'Boiler', labels, '[]') = 'not_ready', 'draft not reviewable';

  -- analyse a1 with a credit
  select * into r from public.start_appliance_analysis(host, a1, 'credit');
  perform public.begin_job(r.job_id);
  perform public.save_appliance_analysis(r.job_id, '{"appliance":{"device_name_en":"Boiler"},"labels":[],"usage":{}}');

  assert public.save_appliance_review(host, a1, 'Boiler', labels, '[{"order":1,"text_en":"Press 난방","warning":false}]') = 'ok', 'save review';
  assert (select count(*) from public.appliance_labels where appliance_id = a1) = 2, '2 labels';
  assert (select idx from public.appliance_labels where appliance_id = a1 and kind = 'led') = 2, 'idx from order';
  assert (select text_original is null and not legible and is_host_added from public.appliance_labels where appliance_id = a1 and idx = 2), 'empty text -> null';

  -- anonymous cannot approve
  select * into r from public.approve_appliance('00000000-0000-0000-0000-0000000000d2', a1, 'x');
  assert r.result = 'anonymous', 'anon approve: ' || r.result;

  -- approve: reserved credit finalized, QR issued
  select * into r from public.approve_appliance(host, a1, 'renders/pins-1.webp');
  assert r.result = 'ok' and length(r.qr_code) = 7, 'approve: ' || r.result;
  code1 := r.qr_code;
  select * into w from public.credit_wallets where user_id = host;
  assert w.balance = 1 and w.reserved = 0, format('after approve %s/%s', w.balance, w.reserved);
  assert (select status = 'ready' and qr_code = code1 and pins_path = 'renders/pins-1.webp' from public.appliances where id = a1), 'ready';
  assert (select label from public.qr_codes where code = code1) = 'A1', 'label A1';
  assert (select bool_and(is_verified) from public.appliance_labels where appliance_id = a1), 'verified after approve';

  -- edit + re-approve: same QR, no charge
  assert public.save_appliance_review(host, a1, 'Boiler', labels, '[]') = 'ok', 'edit approved';
  select * into r from public.approve_appliance(host, a1, 'renders/pins-2.webp');
  assert r.result = 'ok' and r.qr_code = code1, 're-approve keeps code';
  select * into w from public.credit_wallets where user_id = host;
  assert w.balance = 1, 'no second charge: ' || w.balance;

  -- trial appliance (analysed while anonymous, now owned by host): charged 1 at approval, A2
  update public.appliances set status = 'needs_review', is_trial = true where id = a2;
  select * into r from public.approve_appliance(host, a2, 'renders/pins-3.webp');
  assert r.result = 'ok', 'trial approve: ' || r.result;
  assert (select label from public.qr_codes where code = r.qr_code) = 'A2', 'label A2';
  select * into w from public.credit_wallets where user_id = host;
  assert w.balance = 0, 'trial charged: ' || w.balance;

  -- no credits left for another trial appliance
  update public.appliances set status = 'needs_review', approved_at = null, is_trial = true where id = a2;
  delete from public.credit_ledger where idempotency_key = 'trial_charge:' || a2;
  select * into r from public.approve_appliance(host, a2, 'x');
  assert r.result = 'no_credits', 'no credits: ' || r.result;
  raise notice 'review_approve.sql: all assertions passed';
end $$;
rollback;
