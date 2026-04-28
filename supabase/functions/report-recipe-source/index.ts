import { createServiceClient, requireUserId } from "../_shared/auth.ts";

Deno.serve(async (request) => {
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
    .select("source_id")
    .eq("id", recipeId)
    .maybeSingle();

  if (recipeError) {
    return Response.json({ error: recipeError.message }, { status: 500 });
  }

  if (!recipeRow) {
    return Response.json({ error: "Recipe not found" }, { status: 404 });
  }

  const { data: sourceRow, error: sourceReadError } = await supabase
    .schema("catalog")
    .from("recipe_sources")
    .select("broken_report_count")
    .eq("id", recipeRow.source_id)
    .maybeSingle();

  if (sourceReadError) {
    return Response.json({ error: sourceReadError.message }, { status: 500 });
  }

  const { data, error } = await supabase.schema("ops").from("recipe_source_reports").insert({
    recipe_id: recipeId,
    owner_id: ownerId,
    reason: reason ?? "User reported recipe source unavailable."
  }).select("id").single();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  const { error: sourceError } = await supabase
    .schema("catalog")
    .from("recipe_sources")
    .update({
      status: "review_required",
      broken_report_count: (sourceRow?.broken_report_count ?? 0) + 1
    })
    .eq("id", recipeRow.source_id);

  if (sourceError) {
    return Response.json({ error: sourceError.message }, { status: 500 });
  }

  const { error: checkError } = await supabase.schema("ops").from("recipe_source_checks").insert({
    source_id: recipeRow.source_id,
    check_status: "queued"
  });

  if (checkError) {
    return Response.json({ error: checkError.message }, { status: 500 });
  }

  return Response.json({ ok: true, reportId: data });
});
