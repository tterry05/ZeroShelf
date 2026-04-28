import { createServiceClient, requireServiceRoleInvocation } from "../_shared/auth.ts";
import { embedTexts } from "../_shared/gemini.ts";

export async function handler(request: Request) {
  try {
    requireServiceRoleInvocation(request);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Forbidden" }, { status: 403 });
  }

  const { recipe_id: recipeId } = await request.json();

  if (!recipeId) {
    return Response.json({ error: "recipe_id is required" }, { status: 400 });
  }

  const supabase = createServiceClient();

  const { data: jobRow } = await supabase
    .schema("ops")
    .from("recipe_embedding_jobs")
    .select("attempt_count")
    .eq("recipe_id", recipeId)
    .maybeSingle();

  const nextAttempt = (jobRow?.attempt_count ?? 0) + 1;

  await supabase.schema("ops").from("recipe_embedding_jobs").upsert({
    recipe_id: recipeId,
    status: "running",
    attempt_count: nextAttempt,
    last_error: null
  });

  const { data: recipeMeta, error: recipeMetaError } = await supabase
    .schema("catalog")
    .from("recipes")
    .select("title")
    .eq("id", recipeId)
    .maybeSingle();

  if (recipeMetaError || !recipeMeta?.title) {
    await supabase.schema("ops").from("recipe_embedding_jobs").update({
      status: "failed",
      attempt_count: nextAttempt,
      last_error: recipeMetaError?.message ?? "Recipe metadata not found"
    }).eq("recipe_id", recipeId);

    return Response.json({ error: recipeMetaError?.message ?? "Recipe metadata not found" }, { status: 400 });
  }

  const { data: recipeTextRow, error: textError } = await supabase.rpc("format_recipe_embedding_text", {
    p_recipe_id: recipeId
  });
  const { data: ingredientTextRow, error: ingredientTextError } = await supabase.rpc("format_recipe_ingredient_embedding_text", {
    p_recipe_id: recipeId
  });

  if (textError || ingredientTextError || !recipeTextRow || !ingredientTextRow) {
    await supabase.schema("ops").from("recipe_embedding_jobs").update({
      status: "failed",
      attempt_count: nextAttempt,
      last_error: textError?.message ?? ingredientTextError?.message ?? "Recipe embedding text not found"
    }).eq("recipe_id", recipeId);

    return Response.json(
      { error: textError?.message ?? ingredientTextError?.message ?? "Recipe embedding text not found" },
      { status: 400 }
    );
  }

  const [embedding, ingredientEmbedding] = await embedTexts([
    {
      text: String(recipeTextRow),
      options: {
        taskType: "RETRIEVAL_DOCUMENT",
        title: recipeMeta.title
      }
    },
    {
      text: String(ingredientTextRow),
      options: {
        taskType: "RETRIEVAL_DOCUMENT",
        title: recipeMeta.title
      }
    }
  ]);

  const { error: updateError } = await supabase
    .schema("catalog")
    .from("recipes")
    .update({
      embedding,
      embedding_updated_at: new Date().toISOString(),
      ingredient_embedding: ingredientEmbedding,
      ingredient_embedding_updated_at: new Date().toISOString()
    })
    .eq("id", recipeId);

  if (updateError) {
    await supabase.schema("ops").from("recipe_embedding_jobs").update({
      status: "failed",
      attempt_count: nextAttempt,
      last_error: updateError.message
    }).eq("recipe_id", recipeId);

    return Response.json({ error: updateError.message }, { status: 500 });
  }

  await supabase.schema("ops").from("recipe_embedding_jobs").update({
    status: "completed",
    attempt_count: nextAttempt,
    last_error: null
  }).eq("recipe_id", recipeId);

  return Response.json({ ok: true, recipeId });
}

if (import.meta.main) {
  Deno.serve(handler);
}
