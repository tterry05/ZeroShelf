import type { RecipeGoalTag } from "./recipe-goals";

export type MealRole = "lunch" | "dinner" | "either";

export type PantryStatus = "in_draft" | "required" | "baseline";
export type HostedContentStatus = "external_only" | "hosted_snapshot" | "needs_review";

export type CompatibilityKind =
  | "grocery_reuse"
  | "ingredient_similarity"
  | "complementary_variety"
  | "package_fit"
  | "meal_prep"
  | "low_new_item_count"
  | "premium_inventory_use";

export interface CompatibilityReason {
  kind: CompatibilityKind;
  title: string;
  body: string;
}

export interface RecipeIngredient {
  name: string;
  quantity: string;
  pantryStatus: PantryStatus;
}

export interface RecipeQuality {
  score: number | null;
  scoreSource: string | null;
  ratingValue: number | null;
  ratingCount: number | null;
  ratingScale: number | null;
}

export interface RecipeStep {
  stepNumber: number;
  text: string;
  detail: string | null;
  durationText: string | null;
  temperatureText: string | null;
}

export interface HostedRecipeContent {
  status: HostedContentStatus;
  contentSource: string | null;
  authorName: string | null;
  attributionText: string | null;
  yieldText: string | null;
  timeText: string | null;
  heroDescription: string | null;
  equipment: string[];
  instructions: RecipeStep[];
  storageNotes: string | null;
}

export interface Recipe {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publisherName: string | null;
  publisherUrl: string | null;
  sourceCategory: string | null;
  sourceArea: string | null;
  imageUrl: string;
  prepTimeMinutes: number;
  servings: number;
  mealRole: MealRole;
  cuisines: string[];
  dishTypes: string[];
  goalTags: RecipeGoalTag[];
  newItemsCount: number;
  estimatedMealUses: number;
  fitSummary: string;
  reasons: CompatibilityReason[];
  ingredients: RecipeIngredient[];
  quality: RecipeQuality;
  content: HostedRecipeContent;
}

export interface PresetSummary {
  name: string;
  horizonDays: number;
  targetRecipeCount: number;
  eaterCount: number;
  appetiteProfile: "low" | "normal" | "high";
  mealTargets: {
    breakfast: { meals: number; recipes: number };
    lunch: { meals: number; recipes: number };
    dinner: { meals: number; recipes: number };
  };
  householdMembers: Array<{
    id: string;
    label: string;
    ageGroup: "adult" | "teen" | "child";
    sex: "female" | "male" | "unspecified";
    appetiteLevel: 1 | 2 | 3 | 4 | 5;
    targetDailyEnergyKcal: number;
  }>;
  cuisines: string[];
  dietaryTags: string[];
  goalTags: RecipeGoalTag[];
  maxPrepMinutes: number;
  effortLabel: string;
  baselineItems: string[];
  equipment: string[];
}

export interface LeftoverDisclosure {
  ingredient: string;
  amount: string;
  status: "none" | "acceptable_small" | "repair_recommended";
  note: string;
}

export interface SwapSuggestion {
  ingredient: string;
  outgoingRecipeTitle: string;
  incomingRecipeTitle: string;
  note: string;
}

export interface PlanBlock {
  id: string;
  label: string;
  mealRole: MealRole;
  recipeTitle: string;
  explanation?: string;
}

export interface PlanTask {
  id: string;
  title: string;
  detail: string;
  estMinutes?: number;
}

export interface GroceryItem {
  id: string;
  name: string;
  quantity: string;
  aisle: string;
  state: "to_buy" | "owned" | "verified_owned";
  note?: string;
  tempZone?: "cold" | "ambient";
}

export interface ArchivedPlanSummary {
  id: string;
  title: string;
  endedEarly: boolean;
  completedTasks: number;
  totalTasks: number;
  archivedAtLabel: string;
}

export interface FinishedPlan {
  id: string;
  title: string;
  estimatedMealsCovered: number;
  estimatedTotalCost: number;
  marketAccuracyScore: number;
  reuseScore: number;
  selectedRecipeIds: string[];
  systemRecipeIds: string[];
  blocks: PlanBlock[];
  leftovers: LeftoverDisclosure[];
  swapSuggestions: SwapSuggestion[];
  groceryItems: GroceryItem[];
  tasks: PlanTask[];
}
