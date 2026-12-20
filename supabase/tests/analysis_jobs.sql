-- start / begin / save / fail for appliance analysis (0005).
begin;
insert into auth.users(id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000a1', 'host@example.com', false),
  ('00000000-0000-0000-0000-0000000000a2', null, true);
insert into public.properties(id, user_id, name) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'P1'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', 'Trial');
insert into public.appliances(id, property_id, user_id, name, photo_paths) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '', '{x/0.jpg}'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Washer', '{}'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', '', '{y/0.jpg}');

do $$
declare
  host uuid := '00000000-0000-0000-0000-0000000000a1';
  anon uuid := '00000000-0000-0000-0000-0000000000a2';
  a1 uuid := '00000000-0000-0000-0000-0000000000c1';
  a3 uuid := '00000000-0000-0000-0000-0000000000c3';
  r record; j1 uuid; j2 uuid; w public.credit_wallets%rowtype; ap public.appliances%rowtype;
begin
  -- credit path: start reserves 1 credit, double click is busy
  select * into r from public.start_appliance_analysis(host, a1, 'credit');
  assert r.result = 'ok' and r.job_id is not null, 'start ok: ' || r.result;
  j1 := r.job_id;
  select * into r from public.start_appliance_analysis(host, a1, 'credit');
  assert r.result = 'busy', 'second start busy: ' || r.result;
  select * into w from public.credit_wallets where user_id = host;
  assert w.balance = 1 and w.reserved = 1, format('reserved: %s/%s', w.balance, w.reserved);

  -- no photos / not owner
  select * into r from public.start_appliance_analysis(host, '00000000-0000-0000-0000-0000000000c2', 'credit');
  assert r.result = 'no_photos', 'no photos: ' || r.result;
  select * into r from public.start_appliance_analysis(anon, a1, 'trial', 'ip');
  assert r.result = 'not_found', 'other user: ' || r.result;

  -- begin once only
  assert public.begin_job(j1), 'begin';
  assert not public.begin_job(j1), 'begin twice';
  select * into ap from public.appliances where id = a1;
  assert ap.status = 'analyzing', 'analyzing';

  -- retryable failure goes back to queue without refund
  perform public.fail_appliance_analysis(j1, 'api', null, true, 10, 5, 0.001);
  assert (select status from public.jobs where id = j1) = 'queued', 'requeued';
  assert public.begin_job(j1), 'begin attempt 2';

  -- final failure refunds once
  perform public.fail_appliance_analysis(j1, 'needs_closeup', 'closer please');
  perform public.fail_appliance_analysis(j1, 'needs_closeup', 'closer please');
  select * into w from public.credit_wallets where user_id = host;
  assert w.balance = 2 and w.reserved = 0, format('refunded: %s/%s', w.balance, w.reserved);
  select * into ap from public.appliances where id = a1;
  assert ap.status = 'failed' and ap.closeup_hint = 'closer please', 'failed with hint';
  assert (select input_tokens from public.jobs where id = j1) = 10, 'usage kept';

  -- retry after failure is attempt 2 with a fresh reservation, then save
  select * into r from public.start_appliance_analysis(host, a1, 'credit');
  assert r.result = 'ok', 'restart: ' || r.result;
  j2 := r.job_id;
  assert (select analysis_attempt from public.appliances where id = a1) = 2, 'attempt 2';
  perform public.begin_job(j2);
  perform public.save_appliance_analysis(j2, jsonb_build_object(
    'appliance', jsonb_build_object('device_type', 'boiler', 'device_name_en', 'Gas boiler', 'detected_lang', 'ko',
                                    'photo_width', 2000, 'photo_height', 1500, 'steps', '[{"order":1,"text_en":"Press power","warning":false}]'::jsonb,
                                    'safety_notes', '["Hot water"]'::jsonb),
    'labels', '[{"idx":1,"photo_index":0,"text_original":"난방","legible":true,"kind":"button","box":{"x":1,"y":2,"w":30,"h":20},"shape":"rect","function_en":"Heating","action_en":"Turns heating on","risk":"safe","confidence":0.9,"is_verified":true},
                {"idx":2,"photo_index":0,"text_original":null,"legible":false,"kind":"led","box":{"x":100,"y":2,"w":15,"h":15},"shape":"circle","function_en":"Light","action_en":"Shows status","risk":"safe","confidence":0.4,"is_verified":false}]'::jsonb,
    'usage', jsonb_build_object('input_tokens', 1000, 'output_tokens', 500, 'cost_usd', 0.07)));
  select * into ap from public.appliances where id = a1;
  assert ap.status = 'needs_review' and ap.name = 'Gas boiler' and ap.device_type = 'boiler', 'saved appliance';
  assert (select count(*) from public.appliance_labels where appliance_id = a1) = 2, 'labels saved';
  assert (select status from public.jobs where id = j2) = 'succeeded', 'job succeeded';
  select * into r from public.start_appliance_analysis(host, a1, 'credit');
  assert r.result = 'already_analyzed', 'no re-analysis: ' || r.result;

  -- trial path: one free try, failure allows one retry, then used up
  select * into r from public.start_appliance_analysis(anon, a3, 'trial', 'ip1', 3, 300);
  assert r.result = 'ok', 'trial start: ' || r.result;
  perform public.begin_job(r.job_id);
  perform public.fail_appliance_analysis(r.job_id, 'unknown');
  select * into r from public.start_appliance_analysis(anon, a3, 'trial', 'ip1', 3, 300);
  assert r.result = 'ok', 'trial retry: ' || r.result;
  perform public.begin_job(r.job_id);
  perform public.fail_appliance_analysis(r.job_id, 'unknown');
  select * into r from public.start_appliance_analysis(anon, a3, 'trial', 'ip1', 3, 300);
  assert r.result = 'already_used', 'trial used up: ' || r.result;
  assert (select is_trial from public.appliances where id = a3), 'is_trial set';
  assert not exists (select 1 from public.credit_wallets where user_id = anon and balance <> 0), 'anon has no credits';
  raise notice 'analysis_jobs.sql: all assertions passed';
end $$;
rollback;
