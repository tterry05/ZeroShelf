import { createServiceClient, requireUserId } from "../_shared/auth.ts";

export async function handler(request: Request) {
  const { recipeId, reason } = await request.json();

  if (!recipeId) {
    return Response.json({ error: "recipeId is required" }, { status: 400 });
  }

  let ownerId: string;
  try {
    ownerId = await requireUserId(request);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();

  const { data: recipeRow, error: recipeError } = await supabase
    .schema("catalog")
    .from("recipes")
    .select("id")
    .eq("id", recipeId)
    .maybeSingle();

  if (recipeError) {
    return Response.json({ error: recipeError.message }, { status: 500 });
  }

  if (!recipeRow) {
    return Response.json({ error: "Recipe not found" }, { status: 404 });
  }

  const { data, error } = await supabase.rpc("report_recipe_source_issue", {
    p_owner_id: ownerId,
    p_reason: reason ?? "User reported recipe source unavailable.",
    p_recipe_id: recipeId
  });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, reportId: data });
}

if (import.meta.main) {
  Deno.serve(handler);
}
