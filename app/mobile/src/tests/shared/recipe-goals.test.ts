import { describe, expect, it } from "vitest";

import { normalizeRecipeGoalTags, scoreGoalTagOverlap } from "@/shared/recipe-goals";

describe("normalizeRecipeGoalTags", () => {
  it("maps loose marketing phrases into canonical goal tags", () => {
    expect(normalizeRecipeGoalTags(["protein heavy", "Body Build", "meal prep"])).toEqual([
      "high-protein",
      "muscle-gain",
      "meal-prep"
    ]);
  });

  it("drops empty and unsupported values", () => {
    expect(normalizeRecipeGoalTags(["", "unknown", null, undefined, "quick"])).toEqual(["quick"]);
  });
});

describe("scoreGoalTagOverlap", () => {
  it("scores overlap relative to the selected goal tags", () => {
    expect(scoreGoalTagOverlap(["meal-prep", "high-protein"], ["high-protein", "budget"])).toBe(0.5);
  });

  it("returns zero when one side is empty", () => {
    expect(scoreGoalTagOverlap([], ["high-protein"])).toBe(0);
    expect(scoreGoalTagOverlap(["meal-prep"], [])).toBe(0);
  });
});
