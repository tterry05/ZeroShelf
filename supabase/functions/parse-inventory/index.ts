import { createServiceClient, requireUserId } from "../_shared/auth.ts";
import { callGeminiJson, getBackgroundModel } from "../_shared/gemini.ts";
import { inventoryParsingPrompt } from "../_shared/prompts.ts";
import { inventoryParsingSchema } from "../_shared/schemas.ts";

type ParsedInventoryPayload = {
  items: Array<{
    display_name: string;
    canonical_hint: string | null;
    quantity_value: number | null;
    quantity_unit: string | null;
    note: string | null;
  }>;
};

type InventoryAttachmentPayload = {
  base64: string;
  kind: "image" | "video";
  mimeType: string;
  name: string | null;
  uri: string;
};

async function resolveNormalizedIngredientId(
  supabase: ReturnType<typeof createServiceClient>,
  displayName: string,
  canonicalHint: string | null
) {
  const candidates = [canonicalHint, displayName]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.trim())
    .filter(Boolean);

  for (const candidate of candidates) {
    const lower = candidate.toLowerCase();
    const exact = await supabase
      .schema("catalog")
      .from("normalized_ingredients")
      .select("id, display_name")
      .eq("canonical_name", lower)
      .limit(1)
      .maybeSingle();

    if (exact.data?.id) {
      return exact.data;
    }

    const fuzzy = await supabase
      .schema("catalog")
      .from("normalized_ingredients")
      .select("id, display_name")
      .ilike("display_name", `%${candidate}%`)
      .limit(1)
      .maybeSingle();

    if (fuzzy.data?.id) {
      return fuzzy.data;
    }
  }

  return null;
}

export async function handler(request: Request) {
  const { rawText, attachment } = (await request.json()) as {
    attachment?: InventoryAttachmentPayload | null;
    rawText?: string | null;
  };

  const normalizedText = typeof rawText === "string" ? rawText.trim() : "";
  if (!normalizedText && !attachment) {
    return Response.json({ error: "rawText or attachment is required" }, { status: 400 });
  }

  let ownerId: string;
  try {
    ownerId = await requireUserId(request);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const { data: entitlement, error: entitlementError } = await supabase
    .schema("billing")
    .from("user_entitlements")
    .select("plan")
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (entitlementError) {
    return Response.json({ error: entitlementError.message }, { status: 500 });
  }

  if (entitlement?.plan !== "premium") {
    return Response.json({ error: "premium_required", code: "premium_required" }, { status: 402 });
  }

  const { data: snapshotRow, error: snapshotError } = await supabase
    .schema("planner")
    .from("inventory_snapshots")
    .insert({
      owner_id: ownerId,
      preset_id: null,
      raw_input_text: normalizedText || attachment?.name || "",
      parser_model: Deno.env.get("GEMINI_PRIMARY_MODEL") ?? "gemini-3-flash-preview",
      parse_status: "processing"
    })
    .select("id")
    .single();

  if (snapshotError || !snapshotRow) {
    return Response.json({ error: snapshotError?.message ?? "Unable to create inventory snapshot" }, { status: 500 });
  }

  try {
    const userParts = [
      normalizedText ? { text: normalizedText } : null,
      attachment?.base64
        ? {
            inlineData: {
              data: attachment.base64.replace(/^data:[^,]+,/, ""),
              mimeType: attachment.mimeType || (attachment.kind === "video" ? "video/mp4" : "image/jpeg")
            }
          }
        : null
    ].filter(Boolean) as Array<
      | {
          text: string;
        }
      | {
          inlineData: {
            data: string;
            mimeType: string;
          };
        }
    >;

    const parsed = await callGeminiJson<ParsedInventoryPayload>({
      systemInstruction: inventoryParsingPrompt,
      userPrompt: normalizedText || attachment?.name || "Current ingredients media",
      userParts,
      responseJsonSchema: inventoryParsingSchema,
      model: getBackgroundModel(),
      thinkingLevel: "minimal",
      maxOutputTokens: 768
    });

    const rows = [];
    for (const item of parsed.items) {
      const normalized = await resolveNormalizedIngredientId(supabase, item.display_name, item.canonical_hint);
      rows.push({
        snapshot_id: snapshotRow.id,
        normalized_ingredient_id: normalized?.id ?? null,
        display_name: normalized?.display_name ?? item.display_name,
        quantity_value: item.quantity_value,
        quantity_unit: item.quantity_unit,
        normalized_quantity_base: item.quantity_value,
        normalized_base_unit: item.quantity_unit,
        confidence_score: normalized ? 0.9 : 0.5,
        note: item.note
      });
    }

    if (rows.length > 0) {
      const { error: itemsError } = await supabase.schema("planner").from("inventory_items").insert(rows);
      if (itemsError) {
        throw itemsError;
      }
    }

    const { error: updateError } = await supabase
      .schema("planner")
      .from("inventory_snapshots")
      .update({
        parse_status: "completed",
        parsed_at: new Date().toISOString()
      })
      .eq("id", snapshotRow.id);

    if (updateError) {
      throw updateError;
    }

    return Response.json({ ok: true, snapshotId: snapshotRow.id, itemCount: rows.length });
  } catch (error) {
    await supabase
      .schema("planner")
      .from("inventory_snapshots")
      .update({
        parse_status: "failed"
      })
      .eq("id", snapshotRow.id);

    return Response.json(
      { error: error instanceof Error ? error.message : "Inventory parsing failed" },
      { status: 500 }
    );
  }
}

if (import.meta.main) {
  Deno.serve(handler);
}
