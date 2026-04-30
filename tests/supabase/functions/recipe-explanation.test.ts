import { assertEquals } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/recipe-explanation/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import * as gemini from "../../../supabase/functions/_shared/gemini.ts";
import { jsonRequest, readJson, stubModule } from "./_helpers.ts";

Deno.test("recipe-explanation enforces service role", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => {
    throw new Error("Forbidden");
  });

  const response = await handler(jsonRequest("http://localhost", { mode: "compatibility", facts: {} }));
  assertEquals(response.status, 403);

  restoreService.restore();
});

Deno.test("recipe-explanation handles compatibility mode", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);
  const restoreGemini = stubModule(gemini, "callGeminiJson", async () => ({ reasons: [] }));

  const response = await handler(jsonRequest("http://localhost", { mode: "compatibility", facts: { a: 1 } }));
  const payload = await readJson<{ reasons: unknown[] }>(response);
  assertEquals(Array.isArray(payload.reasons), true);

  restoreService.restore();
  restoreGemini.restore();
});

Deno.test("recipe-explanation handles leftover tip mode", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);
  const restoreGemini = stubModule(gemini, "callGeminiJson", async () => ({ title: "Tip", body: "Use it." }));

  const response = await handler(jsonRequest("http://localhost", { mode: "leftover_tip", facts: { b: 2 } }));
  const payload = await readJson<{ title: string }>(response);
  assertEquals(payload.title, "Tip");

  restoreService.restore();
  restoreGemini.restore();
});

Deno.test("recipe-explanation rejects unsupported mode", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);

  const response = await handler(jsonRequest("http://localhost", { mode: "unknown", facts: { c: 3 } }));
  assertEquals(response.status, 400);

  restoreService.restore();
});
