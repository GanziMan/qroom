-- Guide translations (0009).
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000091', 'g@example.com');
insert into public.properties(id, user_id, name, host_lang) values ('00000000-0000-0000-0000-000000000092', '00000000-0000-0000-0000-000000000091', 'P', 'ko');
insert into public.guide_sections(id, property_id, user_id, kind, title, body, items) values
  ('00000000-0000-0000-0000-000000000093', '00000000-0000-0000-0000-000000000092', '00000000-0000-0000-0000-000000000091', 'wifi', '와이파이', null, '[{"label":"Network","value":"home"}]'),
  ('00000000-0000-0000-0000-000000000094', '00000000-0000-0000-0000-000000000092', '00000000-0000-0000-0000-000000000091', 'welcome', '환영해요', '편히 쉬세요', '[]');

do $$
declare p uuid := '00000000-0000-0000-0000-000000000092'; j uuid; s1 uuid := '00000000-0000-0000-0000-000000000093';
begin
  assert public.enqueue_property_translation(p, 'ko') is null, 'host language not translated';
  j := public.enqueue_property_translation(p, 'en');
  assert j is not null and public.enqueue_property_translation(p, 'en') is null, 'deduped';
  perform public.begin_job(j);
  perform public.save_section_translations(j, 'en', 'claude-sonnet-5-5',
    '[{"section_id":"00000000-0000-0000-0000-000000000093","title":"Wi-Fi","body":null,"items":[{"label":"Network","value":"home"}],"source_hash":"h1"},
      {"section_id":"00000000-0000-0000-0000-000000000094","title":"Welcome","body":"Relax","items":[],"source_hash":"h2"}]', 10, 5, 0.001);
  assert (select count(*) from public.section_translations where property_id = p and lang = 'en' and status = 'ready') = 2, 'saved';

  -- host edits the source: translation goes stale; an edited translation is kept
  update public.section_translations set is_edited = true where section_id = '00000000-0000-0000-0000-000000000094';
  update public.guide_sections set items = '[{"label":"Network","value":"home2"}]' where id = s1;
  update public.guide_sections set body = '편히 쉬세요!' where id = '00000000-0000-0000-0000-000000000094';
  assert (select status from public.section_translations where section_id = s1) = 'stale', 'stale after edit';
  assert (select status from public.section_translations where section_id = '00000000-0000-0000-0000-000000000094') = 'ready', 'edited kept';
  update public.guide_sections set sort_order = 5 where id = s1;
  raise notice 'guide.sql: all assertions passed';
end $$;
rollback;
