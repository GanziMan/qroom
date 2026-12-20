-- Run after `supabase db reset`:  psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/credits.sql
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000001', 'test@example.com');
do $$
declare u uuid := '00000000-0000-0000-0000-000000000001'; w public.credit_wallets%rowtype; ok boolean;
begin
  select * into w from public.credit_wallets where user_id = u;
  assert w.balance = 2, 'signup bonus should be 2, got ' || coalesce(w.balance::text, 'null');

  -- reserve -> refund -> refund (duplicate) : balance back to 2
  ok := public.reserve_credits(u, 1, 'appliance', 'a1', 'reserve:appliance:a1:1');
  assert ok, 'reserve should succeed';
  perform public.refund_credits(u, 1, 'appliance', 'a1', 'refund:appliance:a1:1');
  perform public.refund_credits(u, 1, 'appliance', 'a1', 'refund:appliance:a1:1');
  select * into w from public.credit_wallets where user_id = u;
  assert w.balance = 2 and w.reserved = 0, format('after refund: balance=%s reserved=%s', w.balance, w.reserved);

  -- reserve -> finalize -> finalize (duplicate) : balance 1, reserved 0
  perform public.reserve_credits(u, 1, 'appliance', 'a2', 'reserve:appliance:a2:1');
  perform public.reserve_credits(u, 1, 'appliance', 'a3', 'reserve:appliance:a3:1');
  perform public.finalize_credits(u, 1, 'appliance', 'a2', 'finalize:appliance:a2:1');
  perform public.finalize_credits(u, 1, 'appliance', 'a2', 'finalize:appliance:a2:1');
  select * into w from public.credit_wallets where user_id = u;
  assert w.balance = 0 and w.reserved = 1, format('after finalize: balance=%s reserved=%s', w.balance, w.reserved);

  -- insufficient balance
  ok := public.reserve_credits(u, 1, 'appliance', 'a4', 'reserve:appliance:a4:1');
  assert not ok, 'reserve with 0 balance should fail';

  -- webhook grant twice : granted once
  perform public.grant_credits(u, 20, 'subscription', 'subscription', 's1', 'sub:s1:2026-12-01');
  perform public.grant_credits(u, 20, 'subscription', 'subscription', 's1', 'sub:s1:2026-12-01');
  select * into w from public.credit_wallets where user_id = u;
  assert w.balance = 20, 'duplicate grant should be ignored, balance=' || w.balance;

  -- rate limit: 2 allowed, 3rd blocked
  assert public.hit_rate_limit('t', 3600, 2) and public.hit_rate_limit('t', 3600, 2), 'first two allowed';
  assert not public.hit_rate_limit('t', 3600, 2), 'third blocked';
  raise notice 'credits.sql: all assertions passed';
end $$;
rollback;
