export const compatibilityExplanationSchema = {
  type: "object",
  properties: {
    reasons: {
      type: "array",
      minItems: 1,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: [
              "grocery_reuse",
              "ingredient_similarity",
              "complementary_variety",
              "package_fit",
              "meal_prep",
              "low_new_item_count",
              "premium_inventory_use"
            ]
          },
          title: { type: "string" },
          body: { type: "string" }
        },
        required: ["kind", "title", "body"],
        additionalProperties: false
      }
    }
  },
  required: ["reasons"],
  additionalProperties: false
} as const;

export const leftoverTipSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    body: { type: "string" }
  },
  required: ["title", "body"],
  additionalProperties: false
} as const;

export const sourceNormalizationSchema = {
  type: "object",
  properties: {
    title: { type: ["string", "null"] },
    summary: { type: ["string", "null"] },
    source_name: { type: ["string", "null"] },
    source_url: { type: ["string", "null"] },
    image_url: { type: ["string", "null"] },
    source_category: { type: ["string", "null"] },
    source_area: { type: ["string", "null"] },
    servings_default: { type: ["number", "null"] },
    prep_time_minutes: { type: ["integer", "null"] },
    cook_time_minutes: { type: ["integer", "null"] },
    total_time_minutes: { type: ["integer", "null"] },
    meal_role: {
      type: ["string", "null"],
      enum: ["lunch", "dinner", "either", null]
    },
    batch_friendly: { type: ["boolean", "null"] },
    cuisine_tags: {
      type: "array",
      items: { type: "string" }
    },
    dietary_tags: {
      type: "array",
      items: { type: "string" }
    },
    dish_type_tags: {
      type: "array",
      items: { type: "string" }
    },
    goal_tags: {
      type: "array",
      items: {
        type: "string",
        enum: [
          "high-protein",
          "muscle-gain",
          "meal-prep",
          "quick",
          "budget",
          "family-friendly",
          "fiber-forward",
          "lower-carb"
        ]
      }
    },
    equipment_tags: {
      type: "array",
      items: { type: "string" }
    },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        properties: {
          raw_text: { type: "string" },
          quantity: { type: ["string", "null"] },
          optional: { type: ["boolean", "null"] }
        },
        required: ["raw_text", "quantity", "optional"],
        additionalProperties: false
      }
    }
  },
  required: [
    "title",
    "summary",
    "source_name",
    "source_url",
    "image_url",
    "source_category",
    "source_area",
    "servings_default",
    "prep_time_minutes",
    "cook_time_minutes",
    "total_time_minutes",
    "meal_role",
    "batch_friendly",
    "cuisine_tags",
    "dietary_tags",
    "dish_type_tags",
    "goal_tags",
    "equipment_tags",
    "ingredients"
  ],
  additionalProperties: false
} as const;

export const inventoryParsingSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      maxItems: 50,
      items: {
        type: "object",
        properties: {
          display_name: { type: "string" },
          canonical_hint: { type: ["string", "null"] },
          quantity_value: { type: ["number", "null"] },
          quantity_unit: { type: ["string", "null"] },
          note: { type: ["string", "null"] }
        },
        required: ["display_name", "canonical_hint", "quantity_value", "quantity_unit", "note"],
        additionalProperties: false
      }
    }
  },
  required: ["items"],
  additionalProperties: false
} as const;

export const completionSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    added_recipe_ids: {
      type: "array",
      items: { type: "string" }
    },
    recipe_summaries: {
      type: "array",
      items: {
        type: "object",
        properties: {
          recipe_id: { type: "string" },
          fit_summary: { type: "string" },
          new_items_count: { type: "integer" },
          estimated_meal_uses: { type: "integer" },
          reasons: {
            type: "array",
            items: {
              type: "object",
              properties: {
                kind: {
                  type: "string",
                  enum: [
                    "grocery_reuse",
                    "ingredient_similarity",
                    "complementary_variety",
                    "package_fit",
                    "meal_prep",
                    "low_new_item_count",
                    "premium_inventory_use"
                  ]
                },
                title: { type: "string" },
                body: { type: "string" }
              },
              required: ["kind", "title", "body"],
              additionalProperties: false
            }
          }
        },
        required: ["recipe_id", "fit_summary", "new_items_count", "estimated_meal_uses", "reasons"],
        additionalProperties: false
      }
    },
    blocks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          recipe_id: { type: "string" },
          meal_role: {
            type: "string",
            enum: ["lunch", "dinner", "either"]
          },
          explanation: { type: "string" }
        },
        required: ["label", "recipe_id", "meal_role", "explanation"],
        additionalProperties: false
      }
    },
    leftovers: {
      type: "array",
      items: {
        type: "object",
        properties: {
          ingredient_name: { type: "string" },
          amount: { type: "string" },
          status: {
            type: "string",
            enum: ["acceptable_small", "repair_recommended"]
          },
          note: { type: "string" }
        },
        required: ["ingredient_name", "amount", "status", "note"],
        additionalProperties: false
      }
    },
    swap_suggestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          ingredient_name: { type: "string" },
          outgoing_recipe_id: { type: ["string", "null"] },
          incoming_recipe_id: { type: ["string", "null"] },
          note: { type: "string" }
        },
        required: ["ingredient_name", "outgoing_recipe_id", "incoming_recipe_id", "note"],
        additionalProperties: false
      }
    },
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          details: { type: "string" },
          est_minutes: { type: "integer" },
          recipe_id: { type: ["string", "null"] }
        },
        required: ["title", "details", "est_minutes", "recipe_id"],
        additionalProperties: false
      }
    },
    estimated_meals_covered: { type: "integer" },
    reuse_score: { type: "number" }
  },
  required: [
    "title",
    "added_recipe_ids",
    "recipe_summaries",
    "blocks",
    "leftovers",
    "swap_suggestions",
    "tasks",
    "estimated_meals_covered",
    "reuse_score"
  ],
  additionalProperties: false
} as const;
