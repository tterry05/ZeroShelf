import { createClient } from "jsr:@supabase/supabase-js@2";

function getEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

export function createServiceClient() {
  return createClient(getEnv("SUPABASE_URL"), getEnv("SUPABASE_SERVICE_ROLE_KEY"));
}

function getAuthorizationHeader(request: Request) {
  const authorization = request.headers.get("Authorization");
  if (!authorization) {
    throw new Error("Missing Authorization header");
  }

  return authorization;
}

export async function requireUserId(request: Request) {
  const authorization = getAuthorizationHeader(request);

  const client = createClient(getEnv("SUPABASE_URL"), getEnv("SUPABASE_ANON_KEY"), {
    global: {
      headers: {
        Authorization: authorization
      }
    }
  });

  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new Error(error?.message ?? "Invalid user session");
  }

  return data.user.id;
}

export function requireServiceRoleInvocation(request: Request) {
  const authorization = getAuthorizationHeader(request);
  const expectedAuthorization = `Bearer ${getEnv("SUPABASE_SERVICE_ROLE_KEY")}`;
  if (authorization !== expectedAuthorization) {
    throw new Error("Forbidden");
  }
}

export async function maybeUserId(request: Request) {
  try {
    return await requireUserId(request);
  } catch {
    return null;
  }
}
