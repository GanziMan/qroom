-- ============================================================================
-- Qroom — 0007_translations.sql
-- Lazy appliance translations (PRD S7): one job per appliance+language, saved
-- into summary_i18n / appliance_labels.i18n / steps[].i18n in one transaction.
-- ============================================================================

-- New places offer every guest language by default; hosts narrow it in settings later.
alter table public.properties alter column languages set default '{en,ko,ja,zh-Hans,es,de,fr,pt}';

-- Queue a translation unless one exists or is already in flight (10 min). Returns the job id or null.
create or replace function public.enqueue_translation(p_appliance uuid, p_lang text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.appliances%rowtype; v_job uuid;
begin
  select * into a from public.appliances where id = p_appliance for update;
  if not found or a.status <> 'ready' or p_lang = 'en' then return null; end if;
  if a.summary_i18n ? p_lang then return null; end if;
  if exists (select 1 from public.jobs
              where appliance_id = p_appliance and type = 'translate_appliance'
                and payload->>'lang' = p_lang and status in ('queued', 'running')
                and created_at > now() - interval '10 minutes') then
    return null;
  end if;
  insert into public.jobs(user_id, property_id, appliance_id, type, payload)
  values (a.user_id, a.property_id, p_appliance, 'translate_appliance', jsonb_build_object('lang', p_lang))
  returning id into v_job;
  return v_job;
end $$;

-- p_summary: {name, safety_notes[]}; p_labels: [{idx, label, function, action, check}]; p_steps: [text] in step order.
create or replace function public.save_appliance_translation(
  p_job uuid, p_lang text, p_summary jsonb, p_labels jsonb, p_steps jsonb,
  p_input_tokens int, p_output_tokens int, p_cost numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs%rowtype;
begin
  select * into j from public.jobs where id = p_job for update;
  if not found or j.status <> 'running' then return; end if;

  update public.appliances
     set summary_i18n = summary_i18n || jsonb_build_object(p_lang, p_summary),
         steps = coalesce((
           select jsonb_agg(
                    s.v || jsonb_build_object('i18n',
                      coalesce(s.v->'i18n', '{}'::jsonb) || jsonb_build_object(p_lang, p_steps->>(s.ord::int - 1)))
                    order by s.ord)
             from jsonb_array_elements(steps) with ordinality as s(v, ord)), '[]'::jsonb)
   where id = j.appliance_id;

  update public.appliance_labels l
     set i18n = l.i18n || jsonb_build_object(p_lang, x.v - 'idx')
    from jsonb_array_elements(p_labels) as x(v)
   where l.appliance_id = j.appliance_id and l.idx = (x.v->>'idx')::int;

  update public.jobs set status = 'succeeded', finished_at = now(),
         input_tokens = p_input_tokens, output_tokens = p_output_tokens, cost_usd = p_cost
   where id = p_job;
end $$;

create or replace function public.fail_job(p_job uuid, p_error text)
returns void language sql security definer set search_path = '' as $$
  update public.jobs set status = 'failed', finished_at = now(), error = p_error
   where id = p_job and status in ('queued', 'running');
$$;

revoke all on function public.enqueue_translation(uuid,text) from public, anon, authenticated;
revoke all on function public.save_appliance_translation(uuid,text,jsonb,jsonb,jsonb,int,int,numeric) from public, anon, authenticated;
revoke all on function public.fail_job(uuid,text) from public, anon, authenticated;
grant execute on function public.enqueue_translation(uuid,text) to service_role;
grant execute on function public.save_appliance_translation(uuid,text,jsonb,jsonb,jsonb,int,int,numeric) to service_role;
grant execute on function public.fail_job(uuid,text) to service_role;
