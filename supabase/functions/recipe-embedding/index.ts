import { createServiceClient, requireServiceRoleInvocation } from "../_shared/auth.ts";
import { embedText } from "../_shared/gemini.ts";

Deno.serve(async (request) => {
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

  const { data: recipeTextRow, error: textError } = await supabase.rpc("format_recipe_embedding_text", {
    p_recipe_id: recipeId
  });

  if (textError || !recipeTextRow) {
    await supabase.schema("ops").from("recipe_embedding_jobs").update({
      status: "failed",
      attempt_count: nextAttempt,
      last_error: textError?.message ?? "Recipe embedding text not found"
    }).eq("recipe_id", recipeId);

    return Response.json({ error: textError?.message ?? "Recipe embedding text not found" }, { status: 400 });
  }

  const embedding = await embedText(String(recipeTextRow));

  const { error: updateError } = await supabase
    .schema("catalog")
    .from("recipes")
    .update({
      embedding,
      embedding_updated_at: new Date().toISOString()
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
});
