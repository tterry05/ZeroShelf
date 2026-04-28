import { createServiceClient, requireServiceRoleInvocation } from "../_shared/auth.ts";
import { generateRecipeEmbeddings, RecipeEmbeddingError } from "../_shared/recipe-embeddings.ts";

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

  try {
    await generateRecipeEmbeddings(supabase as never, recipeId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Recipe embedding failed";
    const status = error instanceof RecipeEmbeddingError ? error.status : 500;
    await supabase.schema("ops").from("recipe_embedding_jobs").update({
      status: "failed",
      attempt_count: nextAttempt,
      last_error: message
    }).eq("recipe_id", recipeId);

    return Response.json({ error: message }, { status });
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
