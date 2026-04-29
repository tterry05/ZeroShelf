grant usage on schema ops to authenticated, service_role;
grant insert on table ops.agent_logs to authenticated, service_role;
grant insert on table ops.runtime_issue_reports to authenticated, service_role;

create or replace function public.get_onboarding_options()
returns table (
  cuisine_options text[],
  dietary_options text[],
  goal_tag_options text[]
)
language sql
stable
as $$
  with active_recipes as (
    select r.cuisine_tags, r.dietary_tags, r.goal_tags
    from catalog.recipes r
    join catalog.recipe_sources s on s.id = r.source_id
    where r.is_selectable = true
      and s.status = 'active'
  ),
  cuisines as (
    select coalesce(array_agg(distinct normalized_tag order by normalized_tag), array[]::text[]) as values
    from active_recipes r
    cross join lateral unnest(coalesce(r.cuisine_tags, array[]::text[])) as tag
    cross join lateral (select trim(tag) as normalized_tag) normalized
    where nullif(normalized_tag, '') is not null
  ),
  dietary as (
    select coalesce(array_agg(distinct normalized_tag order by normalized_tag), array[]::text[]) as values
    from active_recipes r
    cross join lateral unnest(coalesce(r.dietary_tags, array[]::text[])) as tag
    cross join lateral (select trim(tag) as normalized_tag) normalized
    where nullif(normalized_tag, '') is not null
  ),
  goals as (
    select coalesce(array_agg(distinct normalized_tag order by normalized_tag), array[]::text[]) as values
    from active_recipes r
    cross join lateral unnest(coalesce(r.goal_tags, array[]::text[])) as tag
    cross join lateral (select trim(tag) as normalized_tag) normalized
    where nullif(normalized_tag, '') is not null
  )
  select cuisines.values, dietary.values, goals.values
  from cuisines, dietary, goals;
$$;

revoke all on function public.get_onboarding_options() from public, anon, authenticated;
grant execute on function public.get_onboarding_options() to authenticated, service_role;
