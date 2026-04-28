import { embedTexts } from "./gemini.ts";

type SupabaseClientLike = {
  schema(schemaName: string): {
    from(tableName: string): {
      select(columns: string): {
        eq(column: string, value: string): {
          maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>;
        };
      };
      update(payload: Record<string, unknown>): {
        eq(column: string, value: string): Promise<{ error: { message: string } | null }>;
      };
    };
  };
  rpc(
    name: string,
    args: Record<string, unknown>
  ): Promise<{ data: unknown; error: { message: string } | null }>;
};

export class RecipeEmbeddingError extends Error {
  public readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "RecipeEmbeddingError";
    this.status = status;
  }
}

export async function generateRecipeEmbeddings(supabase: SupabaseClientLike, recipeId: string) {
  const { data: recipeMeta, error: recipeMetaError } = await supabase
    .schema("catalog")
    .from("recipes")
    .select("title")
    .eq("id", recipeId)
    .maybeSingle();

  if (recipeMetaError || !recipeMeta?.title) {
    throw new RecipeEmbeddingError(recipeMetaError?.message ?? "Recipe metadata not found", 400);
  }

  const { data: recipeTextRow, error: textError } = await supabase.rpc("format_recipe_embedding_text", {
    p_recipe_id: recipeId
  });
  const { data: ingredientTextRow, error: ingredientTextError } = await supabase.rpc(
    "format_recipe_ingredient_embedding_text",
    {
      p_recipe_id: recipeId
    }
  );

  if (textError || ingredientTextError || !recipeTextRow || !ingredientTextRow) {
    throw new RecipeEmbeddingError(
      textError?.message ?? ingredientTextError?.message ?? "Recipe embedding text not found",
      400
    );
  }

  const [embedding, ingredientEmbedding] = await embedTexts([
    {
      text: String(recipeTextRow),
      options: {
        taskType: "RETRIEVAL_DOCUMENT",
        title: String(recipeMeta.title)
      }
    },
    {
      text: String(ingredientTextRow),
      options: {
        taskType: "RETRIEVAL_DOCUMENT",
        title: String(recipeMeta.title)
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
    throw new RecipeEmbeddingError(updateError.message, 500);
  }

  return {
    recipeId,
    recipeTitle: String(recipeMeta.title)
  };
}
