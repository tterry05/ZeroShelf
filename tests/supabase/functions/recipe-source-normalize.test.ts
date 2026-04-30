import { assertEquals } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/recipe-source-normalize/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import * as gemini from "../../../supabase/functions/_shared/gemini.ts";
import { jsonRequest, readJson, stubModule } from "./_helpers.ts";

Deno.test("recipe-source-normalize enforces service role", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => {
    throw new Error("Forbidden");
  });

  const response = await handler(jsonRequest("http://localhost", { sourceHtml: "x", sourceUrl: "y" }));
  assertEquals(response.status, 403);

  restoreService.restore();
});

Deno.test("recipe-source-normalize validates required inputs", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);

  const response = await handler(jsonRequest("http://localhost", { sourceUrl: "x" }));
  assertEquals(response.status, 400);

  restoreService.restore();
});

Deno.test("recipe-source-normalize returns normalized payload", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);
  const restoreGemini = stubModule(gemini, "callGeminiJson", async () => ({ title: "Recipe" }));

  const response = await handler(
    jsonRequest("http://localhost", { sourceHtml: "<html/>", sourceUrl: "http://example.com" })
  );
  const payload = await readJson<{ title: string }>(response);
  assertEquals(payload.title, "Recipe");

  restoreService.restore();
  restoreGemini.restore();
});
