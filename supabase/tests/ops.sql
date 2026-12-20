-- Cleanup helpers (0011).
begin;
insert into auth.users(id, email, is_anonymous, created_at) values
  ('00000000-0000-0000-0000-0000000000c1', null, true, now() - interval '8 days'),
  ('00000000-0000-0000-0000-0000000000c2', null, true, now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000000c3', 'h@example.com', false, now() - interval '30 days');
insert into public.properties(id, user_id, name) values ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000c3', 'P');
insert into public.booking_access(property_id, user_id, expires_at) values
  ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000c3', now() - interval '40 days'),
  ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000c3', now() + interval '2 days');
insert into public.rate_limits(key, window_start, count) values ('old', now() - interval '3 days', 1), ('new', now(), 1);

do $$
declare u uuid := '00000000-0000-0000-0000-0000000000c3'; r jsonb;
begin
  assert (select array_agg(x) from public.stale_anonymous_users(7, 100) x) = array['00000000-0000-0000-0000-0000000000c1'::uuid], 'only old anonymous users';
  r := public.cleanup_rows();
  assert (r->>'booking_access')::int = 1, 'expired link removed';
  assert (select count(*) from public.booking_access) = 1, 'live link kept';
  assert (r->>'rate_limits')::int = 1, 'old rate limit removed';

  assert not public.has_renewing_subscription(u), 'no subscription';
  insert into public.subscriptions(user_id, provider_subscription_id, product_key, status, current_period_end, cancel_at_period_end)
  values (u, 'sx', 'pro_1_m', 'active', now() + interval '10 days', false);
  assert public.has_renewing_subscription(u), 'renewing';
  update public.subscriptions set cancel_at_period_end = true, status = 'canceled' where provider_subscription_id = 'sx';
  assert not public.has_renewing_subscription(u), 'canceled at period end is fine';
  raise notice 'ops.sql: all assertions passed';
end $$;
rollback;
