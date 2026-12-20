-- enqueue_translation / save_appliance_translation (0007).
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000071', 't@example.com');
insert into public.properties(id, user_id, name) values ('00000000-0000-0000-0000-000000000072', '00000000-0000-0000-0000-000000000071', 'P');
insert into public.appliances(id, property_id, user_id, name, status, steps, summary_i18n) values
  ('00000000-0000-0000-0000-000000000073', '00000000-0000-0000-0000-000000000072', '00000000-0000-0000-0000-000000000071', 'Boiler', 'ready',
   '[{"order":1,"text_en":"Press power","warning":false},{"order":2,"text_en":"Set 40°C","warning":true}]',
   '{"en":{"name":"Boiler"}}');
insert into public.appliance_labels(appliance_id, user_id, idx, kind, box, risk) values
  ('00000000-0000-0000-0000-000000000073', '00000000-0000-0000-0000-000000000071', 1, 'button', '{}', 'safe'),
  ('00000000-0000-0000-0000-000000000073', '00000000-0000-0000-0000-000000000071', 2, 'dial', '{}', 'danger');

do $$
declare a uuid := '00000000-0000-0000-0000-000000000073'; j uuid; ap public.appliances%rowtype;
begin
  assert (select languages from public.properties where id = '00000000-0000-0000-0000-000000000072') @> '{ja,ko}', 'all languages by default';
  assert public.enqueue_translation(a, 'en') is null, 'en never queued';
  j := public.enqueue_translation(a, 'ja');
  assert j is not null, 'queued ja';
  assert public.enqueue_translation(a, 'ja') is null, 'deduped while queued';
  assert public.begin_job(j), 'begin';
  perform public.save_appliance_translation(j, 'ja',
    '{"name":"ボイラー","safety_notes":["熱いお湯に注意"]}',
    '[{"idx":1,"label":"電源","function":"電源ボタン","action":"オンにします","check":"ok"},
      {"idx":2,"label":"温度","function":"お湯の温度","action":"温度を変えます","check":"mismatch"}]',
    '["電源を押す","40°Cに設定"]', 100, 50, 0.001);
  select * into ap from public.appliances where id = a;
  assert ap.summary_i18n->'ja'->>'name' = 'ボイラー', 'summary saved';
  assert ap.summary_i18n ? 'en', 'en kept';
  assert ap.steps->1->'i18n'->>'ja' = '40°Cに設定' and ap.steps->1->>'text_en' = 'Set 40°C', 'step i18n';
  assert (select i18n->'ja'->>'check' from public.appliance_labels where appliance_id = a and idx = 2) = 'mismatch', 'label i18n';
  assert (select not (i18n->'ja' ? 'idx') from public.appliance_labels where appliance_id = a and idx = 1), 'idx stripped';
  assert public.enqueue_translation(a, 'ja') is null, 'not queued once translated';
  raise notice 'translations.sql: all assertions passed';
end $$;
rollback;
