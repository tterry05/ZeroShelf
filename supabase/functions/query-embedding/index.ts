import { createServiceClient, requireServiceRoleInvocation, requireUserId } from "../_shared/auth.ts";
import { embedText, formatSearchQuery } from "../_shared/gemini.ts";

function hasVerifiedServiceRoleJwt(request: Request) {
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return false;
  }

  const token = authorization.slice("Bearer ".length);
  const parts = token.split(".");
  if (parts.length !== 3) {
    return false;
  }

  try {
    const payload = JSON.parse(atob(parts[1]));
    return payload?.role === "service_role";
  } catch {
    return false;
  }
}

Deno.serve(async (request) => {
  try {
    await requireUserId(request);
  } catch (error) {
    try {
      requireServiceRoleInvocation(request);
    } catch {
      if (hasVerifiedServiceRoleJwt(request)) {
        // `verify_jwt = true` means the gateway already validated this JWT.
      } else {
        return Response.json({ error: error instanceof Error ? error.message : "Unauthorized" }, { status: 401 });
      }
    }
  }

  const { query, recipeId } = await request.json();

  if ((!query || typeof query !== "string") && !recipeId) {
    return Response.json({ error: "query or recipeId is required" }, { status: 400 });
  }

  const supabase = createServiceClient();

  if (recipeId) {
    const { data: recipeRow, error: recipeError } = await supabase
      .schema("catalog")
      .from("recipes")
      .select("embedding")
      .eq("id", recipeId)
      .maybeSingle();

    if (recipeError) {
      return Response.json({ error: recipeError.message }, { status: 500 });
    }

    if (recipeRow?.embedding) {
      return Response.json({ embedding: recipeRow.embedding });
    }

    const { data: recipeText, error: textError } = await supabase.rpc("format_recipe_embedding_text", {
      p_recipe_id: recipeId
    });

    if (textError || !recipeText) {
      return Response.json({ error: textError?.message ?? "Recipe not found" }, { status: 404 });
    }

    const embedding = await embedText(String(recipeText));
    return Response.json({ embedding });
  }

  const embedding = await embedText(formatSearchQuery(query));
  return Response.json({ embedding });
});
