do $$
begin
  if not exists (select 1 from pg_type where typname = 'recipe_content_status') then
    create type recipe_content_status as enum ('external_only', 'hosted_snapshot', 'needs_review');
  end if;
end
$$;
