-- ensure_guide_qr / rotate_qr (0008).
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000081', 'p@example.com'), ('00000000-0000-0000-0000-000000000082', 'o@example.com');
insert into public.properties(id, user_id, name) values ('00000000-0000-0000-0000-000000000083', '00000000-0000-0000-0000-000000000081', 'P');
insert into public.appliances(id, property_id, user_id, name, status) values
  ('00000000-0000-0000-0000-000000000084', '00000000-0000-0000-0000-000000000083', '00000000-0000-0000-0000-000000000081', 'Boiler', 'ready');
insert into public.qr_codes(user_id, property_id, appliance_id, kind, label, code) values
  ('00000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-000000000083', '00000000-0000-0000-0000-000000000084', 'appliance', 'A1', 'OLDCODE');
update public.appliances set qr_code = 'OLDCODE' where id = '00000000-0000-0000-0000-000000000084';

do $$
declare u uuid := '00000000-0000-0000-0000-000000000081'; p uuid := '00000000-0000-0000-0000-000000000083'; g1 text; g2 text; n text; r record;
begin
  g1 := public.ensure_guide_qr(u, p);
  g2 := public.ensure_guide_qr(u, p);
  assert g1 is not null and g1 = g2, 'guide qr created once';
  assert length(g1) = 7, 'guide qr code length';
  assert public.ensure_guide_qr('00000000-0000-0000-0000-000000000082', p) is null, 'other user';

  assert public.rotate_qr('00000000-0000-0000-0000-000000000082', 'OLDCODE') is null, 'other user cannot rotate';
  n := public.rotate_qr(u, 'OLDCODE');
  assert n is not null and n <> 'OLDCODE', 'rotated';
  assert (select qr_code from public.appliances where id = '00000000-0000-0000-0000-000000000084') = n, 'appliance points to new code';
  assert (select label from public.qr_codes where code = n) = 'A1', 'label kept';
  select * into r from public.log_scan('OLDCODE', 'en', '', 'mobile', '', '', true);
  assert not r.is_active, 'old code inactive';
  assert public.rotate_qr(u, 'OLDCODE') is null, 'cannot rotate twice';
  raise notice 'print_qr.sql: all assertions passed';
end $$;
rollback;
