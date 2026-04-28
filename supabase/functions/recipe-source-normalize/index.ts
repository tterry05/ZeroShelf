import { requireServiceRoleInvocation } from "../_shared/auth.ts";
import { callGeminiJson, getBackgroundModel } from "../_shared/gemini.ts";
import { sourceNormalizationPrompt } from "../_shared/prompts.ts";
import { sourceNormalizationSchema } from "../_shared/schemas.ts";

export async function handler(request: Request) {
  try {
    requireServiceRoleInvocation(request);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Forbidden" }, { status: 403 });
  }

  const { sourceHtml, sourceUrl, sourceName } = await request.json();

  if (!sourceHtml || !sourceUrl) {
    return Response.json({ error: "sourceHtml and sourceUrl are required" }, { status: 400 });
  }

  const payload = await callGeminiJson({
    systemInstruction: sourceNormalizationPrompt,
    userPrompt: [
      `Source URL: ${sourceUrl}`,
      `Source Name: ${sourceName ?? "unknown"}`,
      "",
      sourceHtml
    ].join("\n"),
    responseJsonSchema: sourceNormalizationSchema,
    model: getBackgroundModel(),
    thinkingLevel: "low",
    maxOutputTokens: 1200
  });

  return Response.json(payload);
}

if (import.meta.main) {
  Deno.serve(handler);
}
