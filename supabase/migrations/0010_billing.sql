-- PR10: Polar billing. Orders grant credits, subscriptions and lifetime orders set the plan.
-- Every function here is called from the webhook route with the service role, and every
-- one is idempotent: Polar retries deliveries, and the same order can arrive in several events.

alter table public.payments add column if not exists provider_checkout_id text;
create index if not exists payments_checkout_idx on public.payments(provider_checkout_id);

-- Plan rank: more properties wins; lifetime beats a subscription of the same size (no expiry).
create or replace function public.plan_rank(p_plan text)
returns int language sql immutable set search_path = '' as $$
  select case p_plan when 'lifetime_3' then 4 when 'pro_3' then 3 when 'lifetime_1' then 2 when 'pro_1' then 1 else 0 end
$$;

-- Recompute profiles.plan / plan_expires_at from paid lifetime orders and live subscriptions.
-- A subscription counts while it is active, past due or canceled-at-period-end and its period
-- has not ended. Excess properties are never deleted; the app treats them as read-only.
create or replace function public.recompute_plan(p_user uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_plan text := 'free';
  v_expires timestamptz := null;
  r record;
begin
  for r in
    select case p.product_key when 'lifetime_1' then 'lifetime_1' when 'lifetime_3' then 'lifetime_3' end as plan,
           null::timestamptz as expires
      from public.payments p
     where p.user_id = p_user and p.status = 'paid' and p.product_key in ('lifetime_1','lifetime_3')
    union all
    select case when s.product_key like 'pro_3_%' then 'pro_3' else 'pro_1' end,
           s.current_period_end
      from public.subscriptions s
     where s.user_id = p_user
       and s.status in ('active','past_due','canceled')
       and s.current_period_end > now()
  loop
    if public.plan_rank(r.plan) > public.plan_rank(v_plan)
       or (r.plan = v_plan and v_expires is not null and (r.expires is null or r.expires > v_expires)) then
      v_plan := r.plan;
      v_expires := r.expires;
    end if;
  end loop;

  update public.profiles set plan = v_plan, plan_expires_at = v_expires where id = p_user;
  return v_plan;
end $$;

-- Webhook dedupe. Returns false when this delivery was already processed.
create or replace function public.begin_webhook(p_provider text, p_event_id text, p_type text, p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_processed timestamptz;
begin
  insert into public.webhook_events(provider, event_id, event_type, payload)
  values (p_provider, p_event_id, p_type, p_payload)
  on conflict (provider, event_id) do nothing;
  select processed_at into v_processed from public.webhook_events where provider = p_provider and event_id = p_event_id;
  return v_processed is null;
end $$;

create or replace function public.finish_webhook(p_provider text, p_event_id text)
returns void language sql security definer set search_path = '' as $$
  update public.webhook_events set processed_at = now() where provider = p_provider and event_id = p_event_id;
$$;

-- order.paid: record the payment, grant its credits once, refresh the plan.
-- On a renewal (subscription_cycle) unused credits carry over for at most one period:
-- anything above one period's grant is expired before the new grant.
-- Returns: ok | unknown_user
create or replace function public.record_paid_order(
  p_user uuid, p_order_id text, p_checkout_id text, p_subscription_id text, p_customer_id text,
  p_product_id text, p_product_key text, p_product_type text, p_amount_cents int, p_currency text,
  p_billing_reason text, p_credits int, p_payload jsonb
) returns text language plpgsql security definer set search_path = '' as $$
declare v_balance int; v_excess int;
begin
  if not exists (select 1 from public.profiles where id = p_user) then return 'unknown_user'; end if;

  insert into public.payments(user_id, provider_order_id, provider_checkout_id, provider_subscription_id, provider_customer_id,
                              product_id, product_key, product_type, amount_cents, currency, status, credits_granted, raw_payload)
  values (p_user, p_order_id, nullif(p_checkout_id, ''), nullif(p_subscription_id, ''), p_customer_id,
          nullif(p_product_id, ''), p_product_key, p_product_type, p_amount_cents, p_currency, 'paid', p_credits, p_payload)
  on conflict (provider_order_id) do nothing;

  if p_credits > 0 and not exists (select 1 from public.credit_ledger where idempotency_key = 'order:' || p_order_id) then
    if p_billing_reason = 'subscription_cycle' then
      select balance into v_balance from public.credit_wallets where user_id = p_user for update;
      v_excess := coalesce(v_balance, 0) - p_credits;
      if v_excess > 0 then
        update public.credit_wallets set balance = balance - v_excess, updated_at = now() where user_id = p_user;
        insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, idempotency_key, balance_after)
        values (p_user, -v_excess, 'expire', 'order', p_order_id, 'expire:order:' || p_order_id, v_balance - v_excess);
      end if;
    end if;
    perform public.grant_credits(p_user, p_credits,
      case when p_product_type = 'subscription' then 'subscription' else 'purchase' end,
      'order', p_order_id, 'order:' || p_order_id);
  end if;

  perform public.recompute_plan(p_user);
  return 'ok';
end $$;

-- subscription.* : upsert the subscription row and refresh the plan.
-- p_status is already mapped to active | past_due | canceled | revoked.
create or replace function public.record_subscription(
  p_user uuid, p_subscription_id text, p_product_id text, p_product_key text, p_status text,
  p_period_start timestamptz, p_period_end timestamptz, p_cancel_at_period_end boolean
) returns text language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user) then return 'unknown_user'; end if;
  insert into public.subscriptions(user_id, provider_subscription_id, product_id, product_key, status,
                                   current_period_start, current_period_end, cancel_at_period_end, updated_at)
  values (p_user, p_subscription_id, p_product_id, p_product_key, p_status,
          p_period_start, p_period_end, p_cancel_at_period_end, now())
  on conflict (provider_subscription_id) do update
    set product_id = excluded.product_id,
        product_key = excluded.product_key,
        -- a revoked subscription stays revoked even if an older event arrives late
        status = case when public.subscriptions.status = 'revoked' then 'revoked' else excluded.status end,
        current_period_start = excluded.current_period_start,
        current_period_end = excluded.current_period_end,
        cancel_at_period_end = excluded.cancel_at_period_end,
        updated_at = now();
  perform public.recompute_plan(p_user);
  return 'ok';
end $$;

-- order.refunded: mark the payment and, on a full refund, take back what is left of its credits
-- (never more than the current positive balance). A refunded lifetime order drops the plan.
-- Returns: ok | not_found
create or replace function public.record_order_refund(p_order_id text, p_full boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare p public.payments; v_balance int; v_take int;
begin
  select * into p from public.payments where provider_order_id = p_order_id for update;
  if not found then return 'not_found'; end if;

  update public.payments
     set status = case when p_full then 'refunded' else 'partially_refunded' end,
         refunded_at = coalesce(refunded_at, now())
   where id = p.id;

  if p_full and p.credits_granted > 0 then
    select balance into v_balance from public.credit_wallets where user_id = p.user_id;
    v_take := least(p.credits_granted, greatest(coalesce(v_balance, 0), 0));
    if v_take > 0 then
      perform public.revoke_credits(p.user_id, v_take, 'order', p_order_id, 'refund:order:' || p_order_id);
    end if;
  end if;

  perform public.recompute_plan(p.user_id);
  return 'ok';
end $$;

-- Writable properties: the oldest N non-archived ones, N = the plan's property limit.
-- Properties past the limit (after a downgrade) stay live for guests but are read-only for the host.
create or replace function public.property_is_writable(p_user uuid, p_property uuid, p_max int)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from (
      select id from public.properties
       where user_id = p_user and status <> 'archived'
       order by created_at, id
       limit greatest(p_max, 0)
    ) w where w.id = p_property
  )
$$;

revoke all on function public.plan_rank(text) from public, anon, authenticated;
revoke all on function public.recompute_plan(uuid) from public, anon, authenticated;
revoke all on function public.begin_webhook(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.finish_webhook(text, text) from public, anon, authenticated;
revoke all on function public.record_paid_order(uuid, text, text, text, text, text, text, text, int, text, text, int, jsonb) from public, anon, authenticated;
revoke all on function public.record_subscription(uuid, text, text, text, text, timestamptz, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.record_order_refund(text, boolean) from public, anon, authenticated;
revoke all on function public.property_is_writable(uuid, uuid, int) from public, anon, authenticated;

grant execute on function public.plan_rank(text) to service_role;
grant execute on function public.recompute_plan(uuid) to service_role;
grant execute on function public.begin_webhook(text, text, text, jsonb) to service_role;
grant execute on function public.finish_webhook(text, text) to service_role;
grant execute on function public.record_paid_order(uuid, text, text, text, text, text, text, text, int, text, text, int, jsonb) to service_role;
grant execute on function public.record_subscription(uuid, text, text, text, text, timestamptz, timestamptz, boolean) to service_role;
grant execute on function public.record_order_refund(text, boolean) to service_role;
grant execute on function public.property_is_writable(uuid, uuid, int) to service_role;
