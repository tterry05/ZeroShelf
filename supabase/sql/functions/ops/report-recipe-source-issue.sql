create or replace function ops.report_recipe_source_issue(
  p_recipe_id uuid,
  p_owner_id uuid,
  p_reason text
)
returns uuid
language plpgsql
as $$
declare
  report_id uuid;
  target_source_id uuid;
begin
  insert into ops.recipe_source_reports (recipe_id, owner_id, reason)
  values (p_recipe_id, p_owner_id, p_reason)
  returning id into report_id;

  select source_id into target_source_id
  from catalog.recipes
  where id = p_recipe_id;

  update catalog.recipe_sources
  set broken_report_count = broken_report_count + 1,
      status = case
        when status = 'active' then 'review_required'
        else status
      end,
      updated_at = now()
  where id = target_source_id;

  insert into ops.recipe_source_checks (source_id, check_status)
  values (target_source_id, 'queued');

  return report_id;
end;
$$;
