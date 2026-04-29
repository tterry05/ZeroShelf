create or replace function public.ensure_user_entitlement()
returns billing.user_entitlements
language plpgsql
security invoker
as $$
declare
  entitlement billing.user_entitlements;
begin
  insert into billing.user_entitlements (owner_id)
  values (auth.uid())
  on conflict (owner_id) do nothing;

  select *
  into entitlement
  from billing.user_entitlements
  where owner_id = auth.uid();

  return entitlement;
end;
$$;
