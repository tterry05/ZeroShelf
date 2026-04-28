import { requireServiceRoleInvocation } from "../_shared/auth.ts";
import { callGeminiJson, getBackgroundModel } from "../_shared/gemini.ts";
import {
  compatibilityExplanationPrompt,
  leftoverTipPrompt
} from "../_shared/prompts.ts";
import { compatibilityExplanationSchema, leftoverTipSchema } from "../_shared/schemas.ts";

export async function handler(request: Request) {
  try {
    requireServiceRoleInvocation(request);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Forbidden" }, { status: 403 });
  }

  const { mode, facts } = await request.json();

  if (!mode || !facts) {
    return Response.json({ error: "mode and facts are required" }, { status: 400 });
  }

  if (mode === "compatibility") {
    const payload = await callGeminiJson({
      systemInstruction: compatibilityExplanationPrompt,
      userPrompt: JSON.stringify(facts, null, 2),
      responseJsonSchema: compatibilityExplanationSchema,
      model: getBackgroundModel(),
      thinkingLevel: "minimal"
    });

    return Response.json(payload);
  }

  if (mode === "leftover_tip") {
    const payload = await callGeminiJson({
      systemInstruction: leftoverTipPrompt,
      userPrompt: JSON.stringify(facts, null, 2),
      responseJsonSchema: leftoverTipSchema,
      model: getBackgroundModel(),
      thinkingLevel: "minimal"
    });

    return Response.json(payload);
  }

  return Response.json({ error: "Unsupported mode" }, { status: 400 });
}

if (import.meta.main) {
  Deno.serve(handler);
}
