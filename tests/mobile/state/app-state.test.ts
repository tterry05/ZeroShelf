import { describe, expect, it, vi } from "vitest";

import { __test__ } from "@/state/app-state";

vi.mock("@/lib/supabase", () => ({
  revenueCatConfigured: false,
  supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: () => undefined } } })),
        signInAnonymously: vi.fn(),
        signInWithOAuth: vi.fn(),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        resend: vi.fn()
      }
    }
  }));

describe("app-state reducers", () => {
  it("toggleListItem toggles entries", () => {
    expect(__test__.toggleListItem(["a"], "a")).toEqual([]);
    expect(__test__.toggleListItem(["a"], "b")).toEqual(["a", "b"]);
  });

  it("resetPreset restores defaults", () => {
    const preset = __test__.resetPreset();
    expect(preset.id).toBeNull();
    expect(preset.baselineItems.length).toBeGreaterThan(0);
  });

  it("addReportedRecipeId avoids duplicates", () => {
    const { reducer, actions } = __test__.appSlice;
    let state = reducer(__test__.initialState, actions.addReportedRecipeId("r1"));
    state = reducer(state, actions.addReportedRecipeId("r1"));
    expect(state.reportedRecipeIds).toEqual(["r1"]);
  });

  it("clearPlanningData resets collections", () => {
    const { reducer, actions } = __test__.appSlice;
    const stateWithData = {
      ...__test__.initialState,
      draft: { id: "d1", status: "active", targetRecipeCount: 2, selectedRecipeCount: 1, selectedRecipeIds: ["r1"] },
      inventorySnapshot: { id: "s1", rawInputText: "milk", parseStatus: "completed", ingredientIds: [], displayNames: [] },
      selectedRecipes: [{ id: "r1" } as any],
      recommendations: [{ id: "r2" } as any],
      archivedPlans: [{ id: "p1" } as any],
      sourceReportCount: 2,
      reportedRecipeIds: ["r1"]
    };

    const state = reducer(stateWithData, actions.clearPlanningData());
    expect(state.draft).toBeNull();
    expect(state.selectedRecipes).toEqual([]);
    expect(state.recommendations).toEqual([]);
    expect(state.archivedPlans).toEqual([]);
    expect(state.sourceReportCount).toBe(0);
  });

  it("setError updates error field", () => {
    const { reducer, actions } = __test__.appSlice;
    const state = reducer(__test__.initialState, actions.setError("oops"));
    expect(state.error).toBe("oops");
  });

  it("getGuestLabel returns guest for anonymous users", () => {
    expect(__test__.getGuestLabel(null)).toBe("Guest User");
    expect(
      __test__.getGuestLabel({
        id: "u1",
        app_metadata: { provider: "anonymous" }
      } as any)
    ).toBe("Guest User");
  });

  it("summarizeState returns compact snapshot", () => {
    const summary = __test__.summarizeState(__test__.initialState);
    expect(summary).toMatchObject({ authReady: false, selectedRecipeCount: 0 });
  });
});
