-- Polar billing RPCs (0010).
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-0000000000a1', 'b@example.com');

do $$
declare u uuid := '00000000-0000-0000-0000-0000000000a1'; bal int;
begin
  assert (select balance from public.credit_wallets where user_id = u) = 2, 'signup bonus';
  assert public.record_paid_order('00000000-0000-0000-0000-0000000000ff', 'o0', null, null, 'c', 'p', 'lifetime_1', 'one_time', 2900, 'usd', 'purchase', 10, '{}') = 'unknown_user', 'unknown user';

  -- lifetime order: credits once, plan set, no expiry
  assert public.record_paid_order(u, 'o1', 'ch1', null, 'c', 'p1', 'lifetime_1', 'one_time', 2900, 'usd', 'purchase', 10, '{}') = 'ok';
  perform public.record_paid_order(u, 'o1', 'ch1', null, 'c', 'p1', 'lifetime_1', 'one_time', 2900, 'usd', 'purchase', 10, '{}');
  assert (select balance from public.credit_wallets where user_id = u) = 12, 'lifetime credits granted once';
  assert (select plan from public.profiles where id = u) = 'lifetime_1', 'lifetime plan';
  assert (select plan_expires_at from public.profiles where id = u) is null, 'lifetime no expiry';
  assert (select provider_checkout_id from public.payments where provider_order_id = 'o1') = 'ch1', 'checkout id stored';

  -- pro_3 subscription outranks lifetime_1
  perform public.record_subscription(u, 's1', 'p3', 'pro_3_m', 'active', now(), now() + interval '30 days', false);
  perform public.record_paid_order(u, 'o2', 'ch2', 's1', 'c', 'p3', 'pro_3_m', 'subscription', 1900, 'usd', 'subscription_create', 50, '{}');
  assert (select plan from public.profiles where id = u) = 'pro_3', 'pro_3 plan';
  assert (select plan_expires_at from public.profiles where id = u) > now(), 'pro expiry set';
  assert (select balance from public.credit_wallets where user_id = u) = 62, 'sub credits';

  -- renewal: carry over at most one period (50): 62 -> expire 12 -> 50 + 50
  perform public.record_paid_order(u, 'o3', null, 's1', 'c', 'p3', 'pro_3_m', 'subscription', 1900, 'usd', 'subscription_cycle', 50, '{}');
  perform public.record_paid_order(u, 'o3', null, 's1', 'c', 'p3', 'pro_3_m', 'subscription', 1900, 'usd', 'subscription_cycle', 50, '{}');
  assert (select balance from public.credit_wallets where user_id = u) = 100, 'carry-over cap';
  assert exists (select 1 from public.credit_ledger where idempotency_key = 'expire:order:o3' and delta = -12), 'expiry recorded';

  -- canceled at period end keeps pro_3; revoked drops back to lifetime_1, and stays revoked
  perform public.record_subscription(u, 's1', 'p3', 'pro_3_m', 'canceled', now(), now() + interval '30 days', true);
  assert (select plan from public.profiles where id = u) = 'pro_3', 'canceled keeps plan until period end';
  perform public.record_subscription(u, 's1', 'p3', 'pro_3_m', 'revoked', now(), now() + interval '30 days', false);
  perform public.record_subscription(u, 's1', 'p3', 'pro_3_m', 'active', now(), now() + interval '30 days', false);
  assert (select status from public.subscriptions where provider_subscription_id = 's1') = 'revoked', 'revoked is final';
  assert (select plan from public.profiles where id = u) = 'lifetime_1', 'back to lifetime';

  -- expired period no longer counts
  perform public.record_subscription(u, 's2', 'p1', 'pro_1_m', 'active', now() - interval '60 days', now() - interval '30 days', false);
  assert (select plan from public.profiles where id = u) = 'lifetime_1', 'expired sub ignored';

  -- full refund of the lifetime order: credits back (up to balance), plan free
  assert public.record_order_refund('nope', true) = 'not_found';
  perform public.record_order_refund('o1', true);
  perform public.record_order_refund('o1', true);
  assert (select balance from public.credit_wallets where user_id = u) = 90, 'refund revokes once';
  assert (select status from public.payments where provider_order_id = 'o1') = 'refunded';
  assert (select plan from public.profiles where id = u) = 'free', 'refunded lifetime drops plan';

  -- webhook dedupe
  assert public.begin_webhook('polar', 'e1', 'order.paid', '{}'), 'first delivery';
  assert public.begin_webhook('polar', 'e1', 'order.paid', '{}'), 'unfinished delivery is retried';
  perform public.finish_webhook('polar', 'e1');
  assert not public.begin_webhook('polar', 'e1', 'order.paid', '{}'), 'processed delivery skipped';

  -- writable properties: oldest N
  insert into public.properties(id, user_id, name, created_at) values
    ('00000000-0000-0000-0000-0000000000b1', u, 'A', now() - interval '2 days'),
    ('00000000-0000-0000-0000-0000000000b2', u, 'B', now() - interval '1 day');
  assert public.property_is_writable(u, '00000000-0000-0000-0000-0000000000b1', 1), 'oldest writable';
  assert not public.property_is_writable(u, '00000000-0000-0000-0000-0000000000b2', 1), 'over limit read-only';
  assert public.property_is_writable(u, '00000000-0000-0000-0000-0000000000b2', 3), 'within limit';
  raise notice 'billing.sql: all assertions passed';
end $$;
rollback;
