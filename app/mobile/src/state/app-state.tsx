import type {
  ArchivedPlanSummary,
  FinishedPlan,
  Recipe
} from "@zeroshelf/shared";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import { makeRedirectUri } from "expo-auth-session";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import type { Session, User } from "@supabase/supabase-js";
import React from "react";

import {
  addRecipeToDraft,
  archivePlan,
  asErrorMessage,
  clonePreset,
  CurrentPlanBundle,
  DraftState,
  ensureActiveDraft,
  ensureUserEntitlement,
  EntitlementState,
  fetchArchivedPlans,
  fetchCurrentPlan,
  fetchDraft,
  fetchDraftRecipes,
  fetchLatestInventorySnapshot,
  fetchLatestPreset,
  fetchRecipeById,
  fetchRecommendations,
  fetchSourceReportCount,
  InventorySnapshotState,
  parseInventory,
  PlannerPresetState,
  removeRecipeFromDraft,
  reportRecipeSource,
  requestPlanCompletion,
  savePreset,
  startPlan,
  toPremiumSummary,
  toggleTask
} from "@/lib/api";
import { defaultPreset } from "@/lib/defaults";
import { premiumCheckoutUrl, supabase } from "@/lib/supabase";

WebBrowser.maybeCompleteAuthSession();

type CompletionResult = "completed" | "premium_required" | "failed";

type AppStateValue = {
  archivedPlans: ArchivedPlanSummary[];
  authReady: boolean;
  completedTaskIds: string[];
  currentPlan: CurrentPlanBundle | null;
  draft: DraftState | null;
  error: string | null;
  freePlanUsed: boolean;
  inventoryInput: string;
  inventorySnapshot: InventorySnapshotState | null;
  isBusy: boolean;
  isRefreshing: boolean;
  isSignedIn: boolean;
  premium: boolean;
  premiumCheckoutUrl: string | null;
  preset: PlannerPresetState;
  recommendations: Recipe[];
  reportedRecipeIds: string[];
  selectedRecipeIds: string[];
  selectedRecipes: Recipe[];
  sourceReportCount: number;
  user: User | null;
  activePlan: boolean;
  planDetails: FinishedPlan | null;
  planSelectedRecipes: Recipe[];
  planSystemRecipes: Recipe[];
  addRecipe: (recipeId: string) => Promise<void>;
  clearError: () => void;
  completePlan: () => Promise<CompletionResult>;
  finishPlanEarly: () => Promise<void>;
  refresh: () => Promise<void>;
  removeRecipe: (recipeId: string) => Promise<void>;
  reportRecipeSource: (recipeId: string) => Promise<void>;
  saveInventory: () => Promise<void>;
  savePreset: () => Promise<boolean>;
  setEaterCount: (count: number) => void;
  setInventoryInput: (value: string) => void;
  setTargetRecipeCount: (count: number) => void;
  signInAsGuest: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  startPlan: () => Promise<void>;
  toggleBaselineItem: (item: string) => void;
  toggleCuisine: (tag: string) => void;
  toggleDietaryTag: (tag: string) => void;
  toggleEquipment: (item: string) => void;
  toggleTask: (taskId: string) => Promise<void>;
  getRecipeById: (recipeId: string) => Promise<Recipe | null>;
};

const AppStateContext = React.createContext<AppStateValue | null>(null);

function toggleListItem(items: string[], value: string) {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value];
}

function getGuestLabel(user: User | null) {
  if (!user) {
    return "Guest User";
  }

  if ((user as User & { is_anonymous?: boolean }).is_anonymous || user.app_metadata?.provider === "anonymous") {
    return "Guest User";
  }

  return user.email ?? "Signed In User";
}

async function createSessionFromUrl(url: string) {
  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) {
    throw new Error(errorCode);
  }

  const accessToken = params.access_token;
  const refreshToken = params.refresh_token;
  if (!accessToken || !refreshToken) {
    return null;
  }

  const { data, error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken
  });

  if (error) {
    throw error;
  }

  return data.session;
}

function resetPreset() {
  return {
    ...defaultPreset,
    cuisines: [...defaultPreset.cuisines],
    dietaryTags: [...defaultPreset.dietaryTags],
    baselineItems: [...defaultPreset.baselineItems],
    equipment: [...defaultPreset.equipment],
    id: null
  } satisfies PlannerPresetState;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = React.useState(false);
  const [session, setSession] = React.useState<Session | null>(null);
  const [entitlement, setEntitlement] = React.useState<EntitlementState | null>(null);
  const [preset, setPreset] = React.useState<PlannerPresetState>(resetPreset);
  const [draft, setDraft] = React.useState<DraftState | null>(null);
  const [inventorySnapshot, setInventorySnapshot] = React.useState<InventorySnapshotState | null>(null);
  const [inventoryInput, setInventoryInputValue] = React.useState("");
  const [selectedRecipes, setSelectedRecipes] = React.useState<Recipe[]>([]);
  const [recommendations, setRecommendations] = React.useState<Recipe[]>([]);
  const [currentPlan, setCurrentPlan] = React.useState<CurrentPlanBundle | null>(null);
  const [archivedPlans, setArchivedPlans] = React.useState<ArchivedPlanSummary[]>([]);
  const [sourceReportCount, setSourceReportCount] = React.useState(0);
  const [reportedRecipeIds, setReportedRecipeIds] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);

  const inventoryEditedRef = React.useRef(false);
  const presetDirtyRef = React.useRef(false);

  const clearError = React.useCallback(() => {
    setError(null);
  }, []);

  const resetAppState = React.useCallback(() => {
    setEntitlement(null);
    setPreset(resetPreset());
    setDraft(null);
    setInventorySnapshot(null);
    setInventoryInputValue("");
    setSelectedRecipes([]);
    setRecommendations([]);
    setCurrentPlan(null);
    setArchivedPlans([]);
    setSourceReportCount(0);
    setReportedRecipeIds([]);
    presetDirtyRef.current = false;
    inventoryEditedRef.current = false;
  }, []);

  const refresh = React.useCallback(async () => {
    if (!session?.user) {
      resetAppState();
      return;
    }

    setIsRefreshing(true);
    setError(null);

    try {
      const entitlementRow = await ensureUserEntitlement();
      const latestPreset = await fetchLatestPreset();

      setEntitlement(entitlementRow);

      if (!latestPreset) {
        if (!presetDirtyRef.current) {
          setPreset(resetPreset());
        }
        setDraft(null);
        setInventorySnapshot(null);
        setSelectedRecipes([]);
        setRecommendations([]);
        setCurrentPlan(null);
        setArchivedPlans([]);
        setSourceReportCount(0);
        return;
      }

      if (!presetDirtyRef.current) {
        setPreset(clonePreset(latestPreset));
      }

      const [draftId, latestInventory] = await Promise.all([
        ensureActiveDraft(latestPreset.id as string, latestPreset.targetRecipeCount),
        fetchLatestInventorySnapshot(latestPreset.id)
      ]);

      const activeDraft = await fetchDraft(draftId);
      setDraft(activeDraft);
      setInventorySnapshot(latestInventory);

      if (!inventoryEditedRef.current) {
        setInventoryInputValue(latestInventory?.rawInputText ?? "");
      }

      if (!activeDraft) {
        setSelectedRecipes([]);
        setRecommendations([]);
        setCurrentPlan(null);
        setArchivedPlans([]);
        setSourceReportCount(0);
        return;
      }

      const draftRecipes = await fetchDraftRecipes(activeDraft, latestPreset, latestInventory);
      setSelectedRecipes(draftRecipes);

      const [nextRecommendations, nextCurrentPlan, nextArchivedPlans, nextSourceReportCount] = await Promise.all([
        fetchRecommendations(activeDraft, latestPreset, latestInventory, draftRecipes),
        fetchCurrentPlan(latestPreset, latestInventory),
        fetchArchivedPlans(),
        fetchSourceReportCount()
      ]);

      setRecommendations(nextRecommendations);
      setCurrentPlan(nextCurrentPlan);
      setArchivedPlans(nextArchivedPlans);
      setSourceReportCount(nextSourceReportCount);
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to refresh ZeroShelf data."));
    } finally {
      setIsRefreshing(false);
    }
  }, [resetAppState, session?.user]);

  React.useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) {
        return;
      }

      if (sessionError) {
        setError(sessionError.message);
      }

      setSession(data.session ?? null);
      setAuthReady(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });

    const urlSubscription = Linking.addEventListener("url", ({ url }) => {
      void createSessionFromUrl(url).catch((nextError) => {
        setError(asErrorMessage(nextError, "Unable to finish authentication."));
      });
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
      urlSubscription.remove();
    };
  }, []);

  React.useEffect(() => {
    if (!authReady) {
      return;
    }

    if (!session?.user) {
      resetAppState();
      return;
    }

    void refresh();
  }, [authReady, refresh, resetAppState, session?.user]);

  const signInAsGuest = React.useCallback(async () => {
    setBusyAction("auth");
    setError(null);

    try {
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) {
        throw signInError;
      }
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to start a guest session."));
    } finally {
      setBusyAction(null);
    }
  }, []);

  const signInWithGoogle = React.useCallback(async () => {
    setBusyAction("auth");
    setError(null);

    try {
      const redirectTo = makeRedirectUri({
        scheme: "zeroshelf"
      });

      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: {
            access_type: "offline",
            prompt: "consent"
          }
        }
      });

      if (oauthError) {
        throw oauthError;
      }

      if (!data?.url) {
        throw new Error("Google sign-in URL was not returned.");
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === "success") {
        await createSessionFromUrl(result.url);
      }
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to sign in with Google."));
    } finally {
      setBusyAction(null);
    }
  }, []);

  const signOut = React.useCallback(async () => {
    setBusyAction("signout");
    setError(null);

    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw signOutError;
      }
      resetAppState();
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to sign out."));
    } finally {
      setBusyAction(null);
    }
  }, [resetAppState]);

  const savePresetState = React.useCallback(async () => {
    if (!session?.user) {
      return false;
    }

    setBusyAction("preset");
    setError(null);

    try {
      const result = await savePreset(preset);
      presetDirtyRef.current = false;
      setPreset((current) => ({ ...current, id: result.presetId }));
      await refresh();
      return true;
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to save your preset."));
      return false;
    } finally {
      setBusyAction(null);
    }
  }, [preset, refresh, session?.user]);

  const saveInventoryState = React.useCallback(async () => {
    if (!session?.user || !preset.id || !inventoryInput.trim()) {
      return;
    }

    setBusyAction("inventory");
    setError(null);

    try {
      await parseInventory(inventoryInput.trim(), preset.id);
      inventoryEditedRef.current = false;
      await refresh();
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to parse current ingredients."));
    } finally {
      setBusyAction(null);
    }
  }, [inventoryInput, preset.id, refresh, session?.user]);

  const addRecipe = React.useCallback(async (recipeId: string) => {
    if (!draft) {
      return;
    }

    setBusyAction(`add:${recipeId}`);
    setError(null);

    try {
      await addRecipeToDraft(draft.id, recipeId, selectedRecipes.length + 1);
      await refresh();
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to add the recipe."));
    } finally {
      setBusyAction(null);
    }
  }, [draft, refresh, selectedRecipes.length]);

  const removeRecipe = React.useCallback(async (recipeId: string) => {
    if (!draft) {
      return;
    }

    setBusyAction(`remove:${recipeId}`);
    setError(null);

    try {
      await removeRecipeFromDraft(draft.id, recipeId);
      await refresh();
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to remove the recipe."));
    } finally {
      setBusyAction(null);
    }
  }, [draft, refresh]);

  const reportRecipe = React.useCallback(async (recipeId: string) => {
    setBusyAction(`report:${recipeId}`);
    setError(null);

    try {
      await reportRecipeSource(recipeId);
      setReportedRecipeIds((current) => (current.includes(recipeId) ? current : [...current, recipeId]));
      setSourceReportCount((current) => current + 1);
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to report the recipe source."));
    } finally {
      setBusyAction(null);
    }
  }, []);

  const completePlanAction = React.useCallback(async () => {
    if (!draft) {
      return "failed" as CompletionResult;
    }

    setBusyAction("complete");
    setError(null);

    try {
      await requestPlanCompletion(draft.id, inventorySnapshot?.id ?? null);
      await refresh();
      return "completed" as CompletionResult;
    } catch (nextError) {
      const maybeCode = (nextError as Error & { code?: string }).code;
      if (maybeCode === "premium_required" || `${nextError}`.includes("premium_required")) {
        return "premium_required" as CompletionResult;
      }

      setError(asErrorMessage(nextError, "Unable to finish the plan."));
      return "failed" as CompletionResult;
    } finally {
      setBusyAction(null);
    }
  }, [draft, inventorySnapshot?.id, refresh]);

  const startPlanAction = React.useCallback(async () => {
    if (!currentPlan?.finishedPlan.id) {
      return;
    }

    setBusyAction("start");
    setError(null);

    try {
      await startPlan(currentPlan.finishedPlan.id);
      await refresh();
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to start the plan."));
    } finally {
      setBusyAction(null);
    }
  }, [currentPlan?.finishedPlan.id, refresh]);

  const toggleTaskAction = React.useCallback(async (taskId: string) => {
    const completed = currentPlan?.completedTaskIds.includes(taskId) ?? false;

    setBusyAction(`task:${taskId}`);
    setError(null);

    try {
      await toggleTask(taskId, !completed);
      await refresh();
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to update the task."));
    } finally {
      setBusyAction(null);
    }
  }, [currentPlan?.completedTaskIds, refresh]);

  const finishPlanEarlyAction = React.useCallback(async () => {
    if (!currentPlan?.finishedPlan.id) {
      return;
    }

    setBusyAction("archive");
    setError(null);

    try {
      await archivePlan(currentPlan.finishedPlan.id);
      await refresh();
    } catch (nextError) {
      setError(asErrorMessage(nextError, "Unable to archive the active plan."));
    } finally {
      setBusyAction(null);
    }
  }, [currentPlan?.finishedPlan.id, refresh]);

  const getRecipeById = React.useCallback(
    async (recipeId: string) => {
      const recommendationMap = new Map(recommendations.map((recipe) => [recipe.id, recipe]));
      return fetchRecipeById(recipeId, preset, selectedRecipes, inventorySnapshot, recommendationMap);
    },
    [inventorySnapshot, preset, recommendations, selectedRecipes]
  );

  const premiumSummary = React.useMemo(() => toPremiumSummary(entitlement), [entitlement]);
  const completedTaskIds = currentPlan?.completedTaskIds ?? [];

  const value = React.useMemo<AppStateValue>(
    () => ({
      archivedPlans,
      authReady,
      completedTaskIds,
      currentPlan,
      draft,
      error,
      freePlanUsed: premiumSummary.freePlanUsed,
      inventoryInput,
      inventorySnapshot,
      isBusy: busyAction !== null,
      isRefreshing,
      isSignedIn: Boolean(session?.user),
      premium: premiumSummary.premium,
      premiumCheckoutUrl,
      preset,
      recommendations,
      reportedRecipeIds,
      selectedRecipeIds: draft?.selectedRecipeIds ?? [],
      selectedRecipes,
      sourceReportCount,
      user: session?.user ?? null,
      activePlan: currentPlan?.status === "active",
      planDetails: currentPlan?.finishedPlan ?? null,
      planSelectedRecipes: currentPlan?.selectedRecipes ?? [],
      planSystemRecipes: currentPlan?.systemRecipes ?? [],
      addRecipe,
      clearError,
      completePlan: completePlanAction,
      finishPlanEarly: finishPlanEarlyAction,
      refresh,
      removeRecipe,
      reportRecipeSource: reportRecipe,
      saveInventory: saveInventoryState,
      savePreset: savePresetState,
      setEaterCount(count) {
        presetDirtyRef.current = true;
        setPreset((current) => ({ ...current, eaterCount: Math.max(1, count) }));
      },
      setInventoryInput(value) {
        inventoryEditedRef.current = true;
        setInventoryInputValue(value);
      },
      setTargetRecipeCount(count) {
        presetDirtyRef.current = true;
        setPreset((current) => ({ ...current, targetRecipeCount: Math.max(1, count) }));
      },
      signInAsGuest,
      signInWithGoogle,
      signOut,
      startPlan: startPlanAction,
      toggleBaselineItem(item) {
        presetDirtyRef.current = true;
        setPreset((current) => ({ ...current, baselineItems: toggleListItem(current.baselineItems, item) }));
      },
      toggleCuisine(tag) {
        presetDirtyRef.current = true;
        setPreset((current) => ({ ...current, cuisines: toggleListItem(current.cuisines, tag) }));
      },
      toggleDietaryTag(tag) {
        presetDirtyRef.current = true;
        setPreset((current) => ({ ...current, dietaryTags: toggleListItem(current.dietaryTags, tag) }));
      },
      toggleEquipment(item) {
        presetDirtyRef.current = true;
        setPreset((current) => ({ ...current, equipment: toggleListItem(current.equipment, item) }));
      },
      toggleTask: toggleTaskAction,
      getRecipeById
    }),
    [
      addRecipe,
      archivedPlans,
      authReady,
      busyAction,
      clearError,
      completePlanAction,
      completedTaskIds,
      currentPlan,
      draft,
      error,
      finishPlanEarlyAction,
      getRecipeById,
      inventoryInput,
      inventorySnapshot,
      isRefreshing,
      premiumSummary.freePlanUsed,
      premiumSummary.premium,
      preset,
      recommendations,
      refresh,
      removeRecipe,
      reportRecipe,
      reportedRecipeIds,
      saveInventoryState,
      savePresetState,
      selectedRecipes,
      session?.user,
      signInAsGuest,
      signInWithGoogle,
      signOut,
      sourceReportCount,
      startPlanAction,
      toggleTaskAction
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const value = React.use(AppStateContext);
  if (!value) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return value;
}

export function useUserLabel() {
  const { user } = useAppState();
  return getGuestLabel(user);
}
