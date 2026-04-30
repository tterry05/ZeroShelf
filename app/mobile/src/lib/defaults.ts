import { recipeGoalTagOptions, type PresetSummary } from "@zeroshelf/shared";

export const cuisineOptions = ["Mexican", "Italian", "Thai", "Quick Skillet", "Sheet Pan", "Mediterranean"];
export const dietaryOptions = ["Dairy-Free", "Gluten-Free", "Nut Allergy", "Pescatarian"];
export const recipeGoalOptions = recipeGoalTagOptions;
export const baselineOptions = [
  { emoji: "🫒", label: "Cooking Oil" },
  { emoji: "🧂", label: "Salt & Pepper" },
  { emoji: "🌾", label: "Flour" },
  { emoji: "🍚", label: "Rice & Grains" },
  { emoji: "🧈", label: "Butter" },
  { emoji: "🌿", label: "Common Spices" },
  { emoji: "🧄", label: "Garlic & Onion" },
  { emoji: "🥫", label: "Canned Tomatoes" },
  { emoji: "🍝", label: "Pasta & Noodles" },
  { emoji: "🍯", label: "Honey or Sugar" },
  { emoji: "🥣", label: "Stock or Broth" },
  { emoji: "🫘", label: "Beans & Lentils" }
];

export const defaultPreset: PresetSummary = {
  name: "2-Week Routine",
  horizonDays: 14,
  targetRecipeCount: 8,
  eaterCount: 1,
  appetiteProfile: "normal",
  mealTargets: {
    breakfast: { meals: 5, recipes: 3 },
    lunch: { meals: 7, recipes: 4 },
    dinner: { meals: 8, recipes: 5 }
  },
  householdMembers: [
    {
      id: "adult-1",
      label: "Adult 1",
      ageGroup: "adult",
      sex: "unspecified",
      appetiteLevel: 3,
      targetDailyEnergyKcal: 2200
    }
  ],
  cuisines: [],
  dietaryTags: [],
  goalTags: [],
  maxPrepMinutes: 45,
  effortLabel: "Medium",
  baselineItems: ["Cooking Oil", "Salt & Pepper", "Rice & Grains", "Common Spices"],
  equipment: []
};
