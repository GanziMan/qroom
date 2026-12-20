-- ============================================================================
-- Qroom — 0005_analysis_jobs.sql
-- Starting, saving and failing an appliance analysis, each in one transaction.
--  * start_appliance_analysis: lock the appliance, take the free trial (anonymous)
--    or reserve 1 credit (signed in), queue a job. Double clicks get 'busy'.
--  * save_appliance_analysis: labels + appliance fields + job usage, atomically.
--  * fail_appliance_analysis: refund the credit (or give the trial one retry),
--    mark the appliance failed. Idempotent per job.
-- Credit keys follow 0001: reserve|refund|finalize:appliance:{aid}:{attempt}.
-- ============================================================================

alter table public.appliances add column if not exists analysis_attempt int not null default 0;
alter table public.appliances add column if not exists closeup_hint text;

-- A failed trial analysis may be retried once: the claim becomes 'anon_analysis_failed'.
-- Both kinds count toward the per-IP and global daily caps.
create or replace function public.claim_trial_analysis(p_user uuid, p_ip_hash text, p_ip_daily_max int, p_global_daily_max int)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('claim_trial_analysis'));
  if exists (select 1 from public.trial_claims where user_id = p_user and kind = 'anon_analysis') then
    return 'already_used';
  end if;
  if (select count(*) from public.trial_claims
       where kind in ('anon_analysis', 'anon_analysis_failed') and ip_hash = p_ip_hash
         and created_at > now() - interval '1 day') >= p_ip_daily_max then
    return 'ip_limit';
  end if;
  if (select count(*) from public.trial_claims
       where kind in ('anon_analysis', 'anon_analysis_failed')
         and created_at > now() - interval '1 day') >= p_global_daily_max then
    return 'global_limit';
  end if;
  insert into public.trial_claims(user_id, kind, ip_hash) values (p_user, 'anon_analysis', p_ip_hash);
  return 'ok';
end $$;

-- Returns (result, job_id). result: ok | not_found | busy | already_analyzed | no_photos | no_credits
--                                   | already_used | ip_limit | global_limit
-- p_mode 'trial' (anonymous user, uses claim_trial_analysis) or 'credit' (reserves 1 credit).
create or replace function public.start_appliance_analysis(
  p_user uuid, p_appliance uuid, p_mode text,
  p_ip_hash text default null, p_ip_daily_max int default 3, p_global_daily_max int default 300)
returns table(result text, job_id uuid) language plpgsql security definer set search_path = '' as $$
declare a public.appliances%rowtype; v_attempt int; v_claim text; v_job uuid;
begin
  if p_mode not in ('trial', 'credit') then raise exception 'bad mode %', p_mode; end if;
  select * into a from public.appliances where id = p_appliance and user_id = p_user for update;
  if not found then return query select 'not_found'::text, null::uuid; return; end if;
  if a.status in ('queued', 'analyzing') then return query select 'busy'::text, null::uuid; return; end if;
  if a.status in ('needs_review', 'ready') then return query select 'already_analyzed'::text, null::uuid; return; end if;
  if coalesce(array_length(a.photo_paths, 1), 0) = 0 then return query select 'no_photos'::text, null::uuid; return; end if;

  v_attempt := a.analysis_attempt + 1;
  if p_mode = 'trial' then
    v_claim := public.claim_trial_analysis(p_user, coalesce(p_ip_hash, 'none'), p_ip_daily_max, p_global_daily_max);
    if v_claim <> 'ok' then return query select v_claim, null::uuid; return; end if;
  else
    if not public.reserve_credits(p_user, 1, 'appliance', p_appliance::text,
                                  'reserve:appliance:' || p_appliance || ':' || v_attempt) then
      return query select 'no_credits'::text, null::uuid; return;
    end if;
  end if;

  update public.appliances
     set status = 'queued', analysis_attempt = v_attempt, is_trial = (p_mode = 'trial'),
         error = null, closeup_hint = null
   where id = p_appliance;
  insert into public.jobs(user_id, property_id, appliance_id, type, payload)
  values (p_user, a.property_id, p_appliance, 'analyze_appliance',
          jsonb_build_object('attempt', v_attempt, 'mode', p_mode))
  returning id into v_job;
  return query select 'ok'::text, v_job;
end $$;

-- Claim a queued job for running. Returns false if someone else already took it.
create or replace function public.begin_job(p_job uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_app uuid;
begin
  update public.jobs set status = 'running', attempts = attempts + 1, started_at = now()
   where id = p_job and status = 'queued' and attempts < max_attempts
  returning appliance_id into v_app;
  if not found then return false; end if;
  if v_app is not null then
    update public.appliances set status = 'analyzing' where id = v_app and status = 'queued';
  end if;
  return true;
end $$;

-- p_result: { appliance: {...fields}, labels: [...], usage: {input_tokens, output_tokens, cost_usd} }
create or replace function public.save_appliance_analysis(p_job uuid, p_result jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs%rowtype; f jsonb := p_result->'appliance';
begin
  select * into j from public.jobs where id = p_job for update;
  if not found or j.status <> 'running' then return; end if;

  delete from public.appliance_labels where appliance_id = j.appliance_id;
  insert into public.appliance_labels(appliance_id, user_id, idx, photo_index, text_original, legible, kind, box,
                                      shape, function_en, action_en, risk, confidence, is_verified)
  select j.appliance_id, j.user_id, (l->>'idx')::int, (l->>'photo_index')::int, l->>'text_original',
         (l->>'legible')::boolean, l->>'kind', l->'box', l->>'shape', l->>'function_en', l->>'action_en',
         l->>'risk', (l->>'confidence')::numeric, (l->>'is_verified')::boolean
    from jsonb_array_elements(p_result->'labels') l;

  update public.appliances set
    status = 'needs_review',
    name = case when name = '' then coalesce(f->>'device_name_en', 'Appliance') else name end,
    device_type = f->>'device_type',
    device_name_en = f->>'device_name_en',
    brand = f->>'brand',
    model = f->>'model',
    detected_lang = f->>'detected_lang',
    primary_photo_index = coalesce((f->>'primary_photo_index')::int, 0),
    photo_width = (f->>'photo_width')::int,
    photo_height = (f->>'photo_height')::int,
    analysis = f->'analysis',
    analysis_model = f->>'analysis_model',
    verification = f->'verification',
    steps = coalesce(f->'steps', '[]'::jsonb),
    summary_i18n = jsonb_build_object('en', jsonb_build_object(
      'name', f->>'device_name_en', 'safety_notes', coalesce(f->'safety_notes', '[]'::jsonb))),
    error = null,
    analyzed_at = now()
  where id = j.appliance_id;

  update public.jobs set status = 'succeeded', finished_at = now(), error = null,
    input_tokens = coalesce((p_result->'usage'->>'input_tokens')::int, 0),
    output_tokens = coalesce((p_result->'usage'->>'output_tokens')::int, 0),
    cost_usd = coalesce((p_result->'usage'->>'cost_usd')::numeric, 0)
  where id = p_job;
end $$;

-- p_status: 'failed' (refund + failed) or 'needs_closeup' (refund + failed with a hint).
-- p_retry: put the job back in the queue instead (no refund) when attempts remain.
create or replace function public.fail_appliance_analysis(
  p_job uuid, p_error text, p_closeup_hint text default null, p_retry boolean default false,
  p_input_tokens int default 0, p_output_tokens int default 0, p_cost numeric default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs%rowtype; v_attempt int;
begin
  select * into j from public.jobs where id = p_job for update;
  if not found or j.status not in ('running', 'queued') then return; end if;

  update public.jobs set
    input_tokens = input_tokens + p_input_tokens, output_tokens = output_tokens + p_output_tokens,
    cost_usd = cost_usd + p_cost, error = p_error
  where id = p_job;

  if p_retry and j.attempts < j.max_attempts then
    update public.jobs set status = 'queued', scheduled_at = now() + interval '30 seconds' where id = p_job;
    update public.appliances set status = 'queued' where id = j.appliance_id;
    return;
  end if;

  update public.jobs set status = 'failed', finished_at = now() where id = p_job;
  v_attempt := (j.payload->>'attempt')::int;
  if j.payload->>'mode' = 'credit' then
    perform public.refund_credits(j.user_id, 1, 'appliance', j.appliance_id::text,
                                  'refund:appliance:' || j.appliance_id || ':' || v_attempt);
  elsif j.payload->>'mode' = 'trial' then
    -- one retry for a failed free try (e.g. a blurry photo); a second failure keeps the claim
    update public.trial_claims set kind = 'anon_analysis_failed'
     where user_id = j.user_id and kind = 'anon_analysis'
       and not exists (select 1 from public.trial_claims t
                        where t.user_id = j.user_id and t.kind = 'anon_analysis_failed');
  end if;
  update public.appliances set status = 'failed', error = p_error, closeup_hint = p_closeup_hint
   where id = j.appliance_id;
end $$;

revoke all on function public.start_appliance_analysis(uuid,uuid,text,text,int,int) from public, anon, authenticated;
revoke all on function public.begin_job(uuid) from public, anon, authenticated;
revoke all on function public.save_appliance_analysis(uuid,jsonb) from public, anon, authenticated;
revoke all on function public.fail_appliance_analysis(uuid,text,text,boolean,int,int,numeric) from public, anon, authenticated;
grant execute on function public.start_appliance_analysis(uuid,uuid,text,text,int,int) to service_role;
grant execute on function public.begin_job(uuid) to service_role;
grant execute on function public.save_appliance_analysis(uuid,jsonb) to service_role;
grant execute on function public.fail_appliance_analysis(uuid,text,text,boolean,int,int,numeric) to service_role;
