import { assertEquals } from "jsr:@std/assert";

import { maybeUserId, requireServiceRoleInvocation, requireUserId } from "../../../supabase/functions/_shared/auth.ts";
import { jsonRequest, withEnv } from "./_helpers.ts";

Deno.test("requireServiceRoleInvocation accepts exact service role token", async () => {
  const request = jsonRequest("http://localhost", {}, {
    headers: { Authorization: "Bearer service-role" }
  });

  await withEnv({ SUPABASE_SERVICE_ROLE_KEY: "service-role" }, () => {
    requireServiceRoleInvocation(request);
  });
});

Deno.test("requireUserId throws on missing Authorization", async () => {
  const request = jsonRequest("http://localhost", {});
  try {
    await requireUserId(request);
  } catch (error) {
    assertEquals((error as Error).message, "Missing Authorization header");
  }
});

Deno.test("maybeUserId returns null on missing auth", async () => {
  const request = jsonRequest("http://localhost", {});
  const result = await maybeUserId(request);
  assertEquals(result, null);
});
