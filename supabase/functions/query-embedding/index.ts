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

export async function handler(request: Request) {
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

  const { query, recipeId, embeddingKind } = await request.json();

  if ((!query || typeof query !== "string") && !recipeId) {
    return Response.json({ error: "query or recipeId is required" }, { status: 400 });
  }

  const supabase = createServiceClient();

  if (recipeId) {
    const { data: recipeRow, error: recipeError } = await supabase
      .schema("catalog")
      .from("recipes")
      .select("embedding, ingredient_embedding")
      .eq("id", recipeId)
      .maybeSingle();

    if (recipeError) {
      return Response.json({ error: recipeError.message }, { status: 500 });
    }

    const storedEmbedding = embeddingKind === "ingredient" ? recipeRow?.ingredient_embedding : recipeRow?.embedding;
    if (storedEmbedding) {
      return Response.json({ embedding: storedEmbedding });
    }

    const { data: recipeMeta, error: recipeMetaError } = await supabase
      .schema("catalog")
      .from("recipes")
      .select("title")
      .eq("id", recipeId)
      .maybeSingle();

    if (recipeMetaError || !recipeMeta?.title) {
      return Response.json({ error: recipeMetaError?.message ?? "Recipe not found" }, { status: 404 });
    }

    const rpcName = embeddingKind === "ingredient" ? "format_recipe_ingredient_embedding_text" : "format_recipe_embedding_text";
    const { data: recipeText, error: textError } = await supabase.rpc(rpcName, {
      p_recipe_id: recipeId
    });

    if (textError || !recipeText) {
      return Response.json({ error: textError?.message ?? "Recipe not found" }, { status: 404 });
    }

    const embedding = await embedText(String(recipeText), {
      taskType: "RETRIEVAL_DOCUMENT",
      title: recipeMeta.title
    });
    return Response.json({ embedding });
  }

  const embedding = await embedText(formatSearchQuery(query), {
    taskType: "RETRIEVAL_QUERY"
  });
  return Response.json({ embedding });
}

if (import.meta.main) {
  Deno.serve(handler);
}
