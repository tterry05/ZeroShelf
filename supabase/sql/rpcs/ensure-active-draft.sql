create or replace function public.ensure_active_draft(
  p_preset_id uuid,
  p_target_recipe_count integer
)
returns uuid
language plpgsql
security invoker
as $$
declare
  draft_id uuid;
begin
  select id
  into draft_id
  from planner.plan_drafts
  where preset_id = p_preset_id
    and owner_id = auth.uid()
    and status in ('active', 'ready_for_completion')
  order by updated_at desc
  limit 1;

  if draft_id is null then
    insert into planner.plan_drafts (
      owner_id,
      preset_id,
      target_recipe_count
    )
    values (
      auth.uid(),
      p_preset_id,
      p_target_recipe_count
    )
    returning id into draft_id;
  else
    update planner.plan_drafts
    set target_recipe_count = p_target_recipe_count,
        status = 'active'
    where id = draft_id;
  end if;

  return draft_id;
end;
$$;
