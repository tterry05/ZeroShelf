import { assertEquals, assertRejects } from "jsr:@std/assert";

import { callGeminiJson, embedText, embedTexts, formatSearchQuery } from "../../../supabase/functions/_shared/gemini.ts";
import { withEnv } from "./_helpers.ts";

Deno.test("formatSearchQuery trims input", () => {
  assertEquals(formatSearchQuery("  hello  "), "hello");
});

Deno.test("callGeminiJson throws without API key", async () => {
  await assertRejects(() =>
    callGeminiJson({
      systemInstruction: "x",
      userPrompt: "y",
      responseJsonSchema: {}
    })
  );
});

Deno.test("callGeminiJson returns parsed JSON", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: "{\"ok\":true}" }]
            }
          }
        ]
      }),
      { status: 200 }
    );

  await withEnv(
    {
      GEMINI_API_KEY: "test-key",
      GEMINI_PRIMARY_MODEL: "model"
    },
    async () => {
      const payload = await callGeminiJson<{ ok: boolean }>({
        systemInstruction: "x",
        userPrompt: "y",
        responseJsonSchema: {}
      });
      assertEquals(payload.ok, true);
    }
  );

  globalThis.fetch = originalFetch;
});

Deno.test("embedText returns embedding values", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ embedding: { values: [0.1, 0.2, 0.3] } }), { status: 200 });

  await withEnv(
    {
      GEMINI_API_KEY: "test-key",
      GEMINI_EMBEDDING_MODEL: "gemini-embedding-2"
    },
    async () => {
      const embedding = await embedText("hello");
      assertEquals(embedding.length, 3);
    }
  );

  globalThis.fetch = originalFetch;
});

Deno.test("embedTexts batches multiple embeddings in one request", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        embeddings: [
          { values: [0.1, 0.2, 0.3] },
          { values: [0.4, 0.5, 0.6] }
        ]
      }),
      { status: 200 }
    );

  await withEnv(
    {
      GEMINI_API_KEY: "test-key",
      GEMINI_EMBEDDING_MODEL: "gemini-embedding-2"
    },
    async () => {
      const embeddings = await embedTexts([
        { text: "hello" },
        { text: "world" }
      ]);
      assertEquals(embeddings.length, 2);
      assertEquals(embeddings[0]?.length, 3);
      assertEquals(embeddings[1]?.length, 3);
    }
  );

  globalThis.fetch = originalFetch;
});
