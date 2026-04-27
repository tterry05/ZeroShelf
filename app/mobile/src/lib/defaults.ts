import { recipeGoalTagOptions, type PresetSummary } from "@zeroshelf/shared";

export const cuisineOptions = ["Mexican", "Italian", "Thai", "Quick Skillet", "Sheet Pan", "Mediterranean"];
export const dietaryOptions = ["Dairy-Free", "Gluten-Free", "Nut Allergy", "Pescatarian"];
export const recipeGoalOptions = recipeGoalTagOptions;
export const baselineOptions = ["Cooking Oil", "Salt/Pepper", "Flour", "Rice", "Butter", "Common Spices"];
export const equipmentOptions = ["Oven", "Stovetop", "Air Fryer", "Slow Cooker", "Blender"];

export const defaultPreset: PresetSummary = {
  name: "2-Week Routine",
  horizonDays: 14,
  targetRecipeCount: 8,
  eaterCount: 3,
  appetiteProfile: "normal",
  cuisines: ["Mexican", "Italian"],
  dietaryTags: ["Dairy-Free"],
  goalTags: ["meal-prep", "high-protein"],
  maxPrepMinutes: 45,
  effortLabel: "Medium",
  baselineItems: ["Cooking Oil", "Salt/Pepper", "Rice", "Common Spices"],
  equipment: ["Oven", "Stovetop", "Blender"]
};
