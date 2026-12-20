-- Run after `supabase db reset`:  psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/anonymous_trial.sql
begin;
insert into auth.users(id, email, is_anonymous) values ('00000000-0000-0000-0000-0000000000a1', null, true);
insert into auth.users(id, email, is_anonymous) values ('00000000-0000-0000-0000-0000000000a2', null, true);
insert into auth.users(id, email, is_anonymous) values ('00000000-0000-0000-0000-0000000000b1', 'host@example.com', false);
do $$
declare
  a1 uuid := '00000000-0000-0000-0000-0000000000a1';
  a2 uuid := '00000000-0000-0000-0000-0000000000a2';
  b1 uuid := '00000000-0000-0000-0000-0000000000b1';
  pid uuid; aid uuid; r text; bal int;
begin
  -- anonymous users get no credits, permanent users get 2
  assert not exists (select 1 from public.credit_wallets where user_id = a1), 'anonymous user must not get credits';
  assert (select balance from public.credit_wallets where user_id = b1) = 2, 'permanent user gets 2';

  -- trial limits: 1 per user, ip cap 1/day in this test
  r := public.claim_trial_analysis(a1, 'ip-x', 1, 100);  assert r = 'ok', r;
  r := public.claim_trial_analysis(a1, 'ip-x', 1, 100);  assert r = 'already_used', r;
  r := public.claim_trial_analysis(a2, 'ip-x', 1, 100);  assert r = 'ip_limit', r;
  r := public.claim_trial_analysis(a2, 'ip-y', 5, 1);    assert r = 'global_limit', r;

  -- converting a1 (anonymous -> permanent) grants 2 once
  update auth.users set is_anonymous = false, email = 'a1@example.com' where id = a1;
  update auth.users set email = 'a1+again@example.com' where id = a1;
  assert (select balance from public.credit_wallets where user_id = a1) = 2, 'conversion grants 2 once';
  assert (select email from public.profiles where id = a1) = 'a1@example.com', 'profile email copied on conversion';

  -- trial appliance charge is idempotent and respects balance
  insert into public.properties(user_id, name) values (a1, 'Trial') returning id into pid;
  insert into public.appliances(property_id, user_id, name, is_trial) values (pid, a1, 'Boiler', true) returning id into aid;
  assert public.charge_trial_appliance(a1, aid), 'charge ok';
  assert public.charge_trial_appliance(a1, aid), 'second charge is a no-op';
  select balance into bal from public.credit_wallets where user_id = a1;
  assert bal = 1, 'balance after trial charge should be 1, got ' || bal;

  -- adopt: a2 (still anonymous) trial moves into existing account b1
  insert into public.properties(user_id, name) values (a2, 'A2 place') returning id into pid;
  insert into public.appliances(property_id, user_id, name, is_trial) values (pid, a2, 'Washer', true);
  assert public.adopt_anonymous_data(a2, b1) = 1, 'one property moved';
  assert (select user_id from public.properties where id = pid) = b1, 'property owned by b1';
  assert (select count(*) from public.appliances where user_id = b1) = 1, 'appliance moved';
  assert not exists (select 1 from auth.users where id = a2), 'anonymous user deleted';

  -- adopt refuses a permanent source
  begin
    perform public.adopt_anonymous_data(b1, a1);
    assert false, 'adopt from a permanent user must fail';
  exception when raise_exception then null;
  end;
  raise notice 'anonymous_trial.sql: all assertions passed';
end $$;
rollback;
