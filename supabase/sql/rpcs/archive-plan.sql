create or replace function public.archive_plan(
  p_plan_id uuid
)
returns planner.finished_plans
language plpgsql
security invoker
as $$
declare
  plan_row planner.finished_plans;
begin
  update planner.finished_plans
  set status = 'archived',
      archived_at = now()
  where id = p_plan_id
    and owner_id = auth.uid()
  returning * into plan_row;

  return plan_row;
end;
$$;
