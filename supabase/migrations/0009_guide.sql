-- ============================================================================
-- Qroom — 0009_guide.sql
-- Guidebook: translations go stale when the source changes; one translation job
-- per property+language at a time; translations saved in one transaction.
-- ============================================================================

create or replace function public.mark_section_translations_stale()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.title is distinct from old.title or new.body is distinct from old.body or new.items is distinct from old.items then
    update public.section_translations set status = 'stale', updated_at = now()
     where section_id = new.id and status = 'ready' and not is_edited;
  end if;
  return new;
end $$;
drop trigger if exists guide_sections_stale on public.guide_sections;
create trigger guide_sections_stale after update on public.guide_sections
  for each row execute function public.mark_section_translations_stale();

create or replace function public.enqueue_property_translation(p_property uuid, p_lang text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.properties%rowtype; v_job uuid;
begin
  select * into p from public.properties where id = p_property for update;
  if not found or p_lang = p.host_lang then return null; end if;
  if exists (select 1 from public.jobs
              where property_id = p_property and type = 'translate_property'
                and payload->>'lang' = p_lang and status in ('queued', 'running')
                and created_at > now() - interval '10 minutes') then
    return null;
  end if;
  insert into public.jobs(user_id, property_id, type, payload)
  values (p.user_id, p_property, 'translate_property', jsonb_build_object('lang', p_lang))
  returning id into v_job;
  return v_job;
end $$;

-- p_sections: [{section_id, title, body, items, source_hash}]
create or replace function public.save_section_translations(
  p_job uuid, p_lang text, p_model text, p_sections jsonb, p_input_tokens int, p_output_tokens int, p_cost numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs%rowtype;
begin
  select * into j from public.jobs where id = p_job for update;
  if not found or j.status <> 'running' then return; end if;
  insert into public.section_translations(section_id, property_id, user_id, lang, title, body, items, status, source_hash, model)
  select (s->>'section_id')::uuid, j.property_id, j.user_id, p_lang, s->>'title', s->>'body', s->'items', 'ready',
         s->>'source_hash', p_model
    from jsonb_array_elements(p_sections) s
    join public.guide_sections g on g.id = (s->>'section_id')::uuid and g.property_id = j.property_id
  on conflict (section_id, lang) do update
    set title = excluded.title, body = excluded.body, items = excluded.items, status = 'ready',
        source_hash = excluded.source_hash, model = excluded.model, updated_at = now()
    where not public.section_translations.is_edited;
  update public.jobs set status = 'succeeded', finished_at = now(),
         input_tokens = p_input_tokens, output_tokens = p_output_tokens, cost_usd = p_cost
   where id = p_job;
end $$;

revoke all on function public.enqueue_property_translation(uuid,text) from public, anon, authenticated;
revoke all on function public.save_section_translations(uuid,text,text,jsonb,int,int,numeric) from public, anon, authenticated;
grant execute on function public.enqueue_property_translation(uuid,text) to service_role;
grant execute on function public.save_section_translations(uuid,text,text,jsonb,int,int,numeric) to service_role;
