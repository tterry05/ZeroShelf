create or replace function public.get_source_report_count()
returns integer
language sql
stable
security invoker
as $$
  select count(*)::integer
  from ops.recipe_source_reports
  where owner_id = auth.uid();
$$;
