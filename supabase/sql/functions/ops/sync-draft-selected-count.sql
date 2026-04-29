create or replace function ops.sync_draft_selected_count()
returns trigger
language plpgsql
as $$
declare
  target_draft_id uuid;
begin
  target_draft_id := coalesce(new.draft_id, old.draft_id);

  update planner.plan_drafts
  set selected_recipe_count = (
    select count(*)
    from planner.plan_draft_recipes
    where draft_id = target_draft_id
  ),
  updated_at = now()
  where id = target_draft_id;

  return coalesce(new, old);
end;
$$;
