-- Ensure private schema exists and is protected
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon, authenticated;

-- Create the actual deletion function with security definer in the private schema
-- This satisfies the rule to not put security definer functions in exposed schemas.
CREATE OR REPLACE FUNCTION private.delete_user(user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Delete the user from auth.users.
  -- This will cascade to public tables if foreign keys are configured with ON DELETE CASCADE.
  DELETE FROM auth.users WHERE id = user_id;
END;
$$;

-- Create the public wrapper function that is NOT security definer
-- This is what the frontend will call via Supabase RPC.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_user_id uuid;
BEGIN
  current_user_id := auth.uid();
  
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Call the private security definer function to actually delete the user
  PERFORM private.delete_user(current_user_id);
END;
$$;

-- Ensure only authenticated users can execute the public function
REVOKE EXECUTE ON FUNCTION public.delete_my_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
