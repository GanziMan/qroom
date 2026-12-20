-- PR12: operations. Cleanup helpers for the daily cron and a guard for account deletion.

-- Anonymous (try-first) users whose trial was never saved to an account.
create or replace function public.stale_anonymous_users(p_days int, p_limit int)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select id from auth.users
   where is_anonymous and created_at < now() - make_interval(days => p_days)
   order by created_at
   limit p_limit
$$;

-- Row cleanup that needs no Storage calls. Returns counts per table.
create or replace function public.cleanup_rows()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n_links int; n_scans int; n_limits int; n_hooks int; n_jobs int;
begin
  delete from public.booking_access
   where (expires_at < now() - interval '30 days') or (revoked and created_at < now() - interval '30 days');
  get diagnostics n_links = row_count;
  delete from public.qr_scans where scanned_at < now() - interval '12 months';
  get diagnostics n_scans = row_count;
  delete from public.rate_limits where window_start < now() - interval '2 days';
  get diagnostics n_limits = row_count;
  delete from public.webhook_events where processed_at is not null and processed_at < now() - interval '90 days';
  get diagnostics n_hooks = row_count;
  delete from public.jobs where status in ('succeeded','failed') and finished_at < now() - interval '90 days';
  get diagnostics n_jobs = row_count;
  return jsonb_build_object('booking_access', n_links, 'qr_scans', n_scans, 'rate_limits', n_limits, 'webhook_events', n_hooks, 'jobs', n_jobs);
end $$;

-- An account with a subscription that still renews must cancel it in the Polar portal first,
-- otherwise Polar keeps charging a customer we no longer have.
create or replace function public.has_renewing_subscription(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscriptions
     where user_id = p_user and status in ('active','past_due') and not coalesce(cancel_at_period_end, false)
       and current_period_end > now()
  )
$$;

revoke all on function public.stale_anonymous_users(int, int) from public, anon, authenticated;
revoke all on function public.cleanup_rows() from public, anon, authenticated;
revoke all on function public.has_renewing_subscription(uuid) from public, anon, authenticated;
grant execute on function public.stale_anonymous_users(int, int) to service_role;
grant execute on function public.cleanup_rows() to service_role;
grant execute on function public.has_renewing_subscription(uuid) to service_role;
