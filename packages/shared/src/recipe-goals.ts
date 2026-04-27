export const recipeGoalTagOptions = [
  {
    id: "high-protein",
    label: "High Protein",
    description: "Protein-forward meals for people prioritizing recovery or satiety."
  },
  {
    id: "muscle-gain",
    label: "Muscle Gain",
    description: "Heavier meals suitable for bodybuilding or bulking routines."
  },
  {
    id: "meal-prep",
    label: "Meal Prep",
    description: "Recipes that hold up well across repeated lunches or dinners."
  },
  {
    id: "quick",
    label: "Quick",
    description: "Lower-friction meals for fast weeknight cooking."
  },
  {
    id: "budget",
    label: "Budget",
    description: "Value-conscious recipes that avoid expensive ingredient drift."
  },
  {
    id: "family-friendly",
    label: "Family Friendly",
    description: "Broad-appeal meals with lower pickiness risk."
  },
  {
    id: "fiber-forward",
    label: "Fiber Forward",
    description: "Meals emphasizing legumes, vegetables, and whole-food bulk."
  },
  {
    id: "lower-carb",
    label: "Lower Carb",
    description: "Meals skewed away from carb-heavy bases."
  }
] as const;

export type RecipeGoalTag = (typeof recipeGoalTagOptions)[number]["id"];

const goalTagAliasMap: Record<string, RecipeGoalTag> = {
  "body build": "muscle-gain",
  "bodybuilder": "muscle-gain",
  bodybuilding: "muscle-gain",
  bulking: "muscle-gain",
  "family friendly": "family-friendly",
  "fiber rich": "fiber-forward",
  "high protein": "high-protein",
  "high-protein": "high-protein",
  "low carb": "lower-carb",
  "lower carb": "lower-carb",
  "meal prep": "meal-prep",
  "muscle gain": "muscle-gain",
  "protein heavy": "high-protein",
  quick: "quick"
};

const allowedGoalTags = new Set<RecipeGoalTag>(recipeGoalTagOptions.map((tag) => tag.id));

export function normalizeRecipeGoalTags(tags: Array<string | null | undefined>): RecipeGoalTag[] {
  const normalized = new Set<RecipeGoalTag>();

  for (const value of tags) {
    if (!value) {
      continue;
    }

    const trimmed = value.trim().toLowerCase();
    if (!trimmed) {
      continue;
    }

    const direct = allowedGoalTags.has(trimmed as RecipeGoalTag) ? (trimmed as RecipeGoalTag) : null;
    const aliased = goalTagAliasMap[trimmed] ?? null;
    const nextValue = direct ?? aliased;
    if (nextValue) {
      normalized.add(nextValue);
    }
  }

  return [...normalized];
}

export function scoreGoalTagOverlap(selected: RecipeGoalTag[], candidate: RecipeGoalTag[]) {
  if (selected.length === 0 || candidate.length === 0) {
    return 0;
  }

  const candidateSet = new Set(candidate);
  const matches = selected.filter((tag) => candidateSet.has(tag)).length;
  return matches / selected.length;
}
