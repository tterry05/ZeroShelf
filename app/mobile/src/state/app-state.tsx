import type {
  ArchivedPlanSummary,
  FinishedPlan,
  Recipe,
  RecipeGoalTag
} from "@zeroshelf/shared";
import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import { makeRedirectUri } from "expo-auth-session";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Provider, useDispatch, useSelector } from "react-redux";
import type { User } from "@supabase/supabase-js";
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
import { revenueCatConfigured, supabase } from "@/lib/supabase";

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
  revenueCatConfigured: boolean;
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
  toggleGoalTag: (tag: RecipeGoalTag) => void;
  toggleTask: (taskId: string) => Promise<void>;
  getRecipeById: (recipeId: string) => Promise<Recipe | null>;
};

type AppStateSlice = {
  archivedPlans: ArchivedPlanSummary[];
  authReady: boolean;
  busyAction: string | null;
  currentPlan: CurrentPlanBundle | null;
  draft: DraftState | null;
  entitlement: EntitlementState | null;
  error: string | null;
  inventoryInput: string;
  inventorySnapshot: InventorySnapshotState | null;
  isRefreshing: boolean;
  preset: PlannerPresetState;
  recommendations: Recipe[];
  reportedRecipeIds: string[];
  selectedRecipes: Recipe[];
  sourceReportCount: number;
  user: User | null;
};

const AppStateContext = React.createContext<AppStateValue | null>(null);

function toggleListItem<T extends string>(items: T[], value: T) {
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
    goalTags: [...defaultPreset.goalTags],
    baselineItems: [...defaultPreset.baselineItems],
    equipment: [...defaultPreset.equipment],
    id: null
  } satisfies PlannerPresetState;
}

const initialState: AppStateSlice = {
  archivedPlans: [],
  authReady: false,
  busyAction: null,
  currentPlan: null,
  draft: null,
  entitlement: null,
  error: null,
  inventoryInput: "",
  inventorySnapshot: null,
  isRefreshing: false,
  preset: resetPreset(),
  recommendations: [],
  reportedRecipeIds: [],
  selectedRecipes: [],
  sourceReportCount: 0,
  user: null
};

const appSlice = createSlice({
  name: "appState",
  initialState,
  reducers: {
    addReportedRecipeId(state, action: PayloadAction<string>) {
      if (!state.reportedRecipeIds.includes(action.payload)) {
        state.reportedRecipeIds.push(action.payload);
      }
    },
    clearError(state) {
      state.error = null;
    },
    clearPlanningData(state) {
      state.draft = null;
      state.inventorySnapshot = null;
      state.selectedRecipes = [];
      state.recommendations = [];
      state.currentPlan = null;
      state.archivedPlans = [];
      state.sourceReportCount = 0;
      state.reportedRecipeIds = [];
    },
    patchPreset(state, action: PayloadAction<Partial<PlannerPresetState>>) {
      state.preset = {
        ...state.preset,
        ...action.payload
      };
    },
    resetWorkspaceState(state) {
      state.archivedPlans = [];
      state.busyAction = null;
      state.currentPlan = null;
      state.draft = null;
      state.entitlement = null;
      state.error = null;
      state.inventoryInput = "";
      state.inventorySnapshot = null;
      state.isRefreshing = false;
      state.preset = resetPreset();
      state.recommendations = [];
      state.reportedRecipeIds = [];
      state.selectedRecipes = [];
      state.sourceReportCount = 0;
    },
    setArchivedPlans(state, action: PayloadAction<ArchivedPlanSummary[]>) {
      state.archivedPlans = action.payload;
    },
    setAuthReady(state, action: PayloadAction<boolean>) {
      state.authReady = action.payload;
    },
    setBusyAction(state, action: PayloadAction<string | null>) {
      state.busyAction = action.payload;
    },
    setCurrentPlan(state, action: PayloadAction<CurrentPlanBundle | null>) {
      state.currentPlan = action.payload;
    },
    setDraft(state, action: PayloadAction<DraftState | null>) {
      state.draft = action.payload;
    },
    setEntitlement(state, action: PayloadAction<EntitlementState | null>) {
      state.entitlement = action.payload;
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    setInventoryInput(state, action: PayloadAction<string>) {
      state.inventoryInput = action.payload;
    },
    setInventorySnapshot(state, action: PayloadAction<InventorySnapshotState | null>) {
      state.inventorySnapshot = action.payload;
    },
    setIsRefreshing(state, action: PayloadAction<boolean>) {
      state.isRefreshing = action.payload;
    },
    setPreset(state, action: PayloadAction<PlannerPresetState>) {
      state.preset = action.payload;
    },
    setRecommendations(state, action: PayloadAction<Recipe[]>) {
      state.recommendations = action.payload;
    },
    setReportedRecipeIds(state, action: PayloadAction<string[]>) {
      state.reportedRecipeIds = action.payload;
    },
    setSelectedRecipes(state, action: PayloadAction<Recipe[]>) {
      state.selectedRecipes = action.payload;
    },
    setSourceReportCount(state, action: PayloadAction<number>) {
      state.sourceReportCount = action.payload;
    },
    setUser(state, action: PayloadAction<User | null>) {
      state.user = action.payload;
    }
  }
});

const appStore = configureStore({
  reducer: {
    appState: appSlice.reducer
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false
    })
});

type RootState = ReturnType<typeof appStore.getState>;
type AppDispatch = typeof appStore.dispatch;

function AppStateProviderInner({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch<AppDispatch>();
  const {
    archivedPlans,
    authReady,
    busyAction,
    currentPlan,
    draft,
    entitlement,
    error,
    inventoryInput,
    inventorySnapshot,
    isRefreshing,
    preset,
    recommendations,
    reportedRecipeIds,
    selectedRecipes,
    sourceReportCount,
    user
  } = useSelector((state: RootState) => state.appState);
  const inventoryEditedRef = React.useRef(false);
  const presetDirtyRef = React.useRef(false);

  const clearError = React.useCallback(() => {
    dispatch(appSlice.actions.clearError());
  }, [dispatch]);

  const resetAppState = React.useCallback(() => {
    dispatch(appSlice.actions.resetWorkspaceState());
    presetDirtyRef.current = false;
    inventoryEditedRef.current = false;
  }, [dispatch]);

  const refresh = React.useCallback(async () => {
    if (!user) {
      resetAppState();
      return;
    }

    dispatch(appSlice.actions.setIsRefreshing(true));
    dispatch(appSlice.actions.setError(null));

    try {
      const entitlementRow = await ensureUserEntitlement();
      const latestPreset = await fetchLatestPreset();

      dispatch(appSlice.actions.setEntitlement(entitlementRow));

      if (!latestPreset) {
        if (!presetDirtyRef.current) {
          dispatch(appSlice.actions.setPreset(resetPreset()));
        }
        dispatch(appSlice.actions.clearPlanningData());
        return;
      }

      if (!presetDirtyRef.current) {
        dispatch(appSlice.actions.setPreset(clonePreset(latestPreset)));
      }

      const [draftId, latestInventory] = await Promise.all([
        ensureActiveDraft(latestPreset.id as string, latestPreset.targetRecipeCount),
        fetchLatestInventorySnapshot(latestPreset.id)
      ]);

      const activeDraft = await fetchDraft(draftId);
      dispatch(appSlice.actions.setDraft(activeDraft));
      dispatch(appSlice.actions.setInventorySnapshot(latestInventory));

      if (!inventoryEditedRef.current) {
        dispatch(appSlice.actions.setInventoryInput(latestInventory?.rawInputText ?? ""));
      }

      if (!activeDraft) {
        dispatch(appSlice.actions.setSelectedRecipes([]));
        dispatch(appSlice.actions.setRecommendations([]));
        dispatch(appSlice.actions.setCurrentPlan(null));
        dispatch(appSlice.actions.setArchivedPlans([]));
        dispatch(appSlice.actions.setSourceReportCount(0));
        dispatch(appSlice.actions.setReportedRecipeIds([]));
        return;
      }

      const draftRecipes = await fetchDraftRecipes(activeDraft, latestPreset, latestInventory);
      dispatch(appSlice.actions.setSelectedRecipes(draftRecipes));

      const [nextRecommendations, nextCurrentPlan, nextArchivedPlans, nextSourceReportCount] = await Promise.all([
        fetchRecommendations(activeDraft, latestPreset, latestInventory, draftRecipes),
        fetchCurrentPlan(latestPreset, latestInventory),
        fetchArchivedPlans(),
        fetchSourceReportCount()
      ]);

      dispatch(appSlice.actions.setRecommendations(nextRecommendations));
      dispatch(appSlice.actions.setCurrentPlan(nextCurrentPlan));
      dispatch(appSlice.actions.setArchivedPlans(nextArchivedPlans));
      dispatch(appSlice.actions.setSourceReportCount(nextSourceReportCount));
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to refresh ZeroShelf data.")));
    } finally {
      dispatch(appSlice.actions.setIsRefreshing(false));
    }
  }, [dispatch, resetAppState, user]);

  React.useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) {
        return;
      }

      if (sessionError) {
        dispatch(appSlice.actions.setError(sessionError.message));
      }

      dispatch(appSlice.actions.setUser(data.session?.user ?? null));
      dispatch(appSlice.actions.setAuthReady(true));
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      dispatch(appSlice.actions.setUser(nextSession?.user ?? null));
      dispatch(appSlice.actions.setAuthReady(true));
    });

    const urlSubscription = Linking.addEventListener("url", ({ url }) => {
      void createSessionFromUrl(url).catch((nextError) => {
        dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to finish authentication.")));
      });
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
      urlSubscription.remove();
    };
  }, [dispatch]);

  React.useEffect(() => {
    if (!authReady) {
      return;
    }

    if (!user) {
      resetAppState();
      return;
    }

    void refresh();
  }, [authReady, refresh, resetAppState, user]);

  const signInAsGuest = React.useCallback(async () => {
    dispatch(appSlice.actions.setBusyAction("auth"));
    dispatch(appSlice.actions.setError(null));

    try {
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) {
        throw signInError;
      }
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to start a guest session.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch]);

  const signInWithGoogle = React.useCallback(async () => {
    dispatch(appSlice.actions.setBusyAction("auth"));
    dispatch(appSlice.actions.setError(null));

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
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to sign in with Google.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch]);

  const signOut = React.useCallback(async () => {
    dispatch(appSlice.actions.setBusyAction("signout"));
    dispatch(appSlice.actions.setError(null));

    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw signOutError;
      }
      resetAppState();
      dispatch(appSlice.actions.setUser(null));
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to sign out.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch, resetAppState]);

  const savePresetState = React.useCallback(async () => {
    if (!user) {
      return false;
    }

    dispatch(appSlice.actions.setBusyAction("preset"));
    dispatch(appSlice.actions.setError(null));

    try {
      const result = await savePreset(preset);
      presetDirtyRef.current = false;
      dispatch(appSlice.actions.patchPreset({ id: result.presetId }));
      await refresh();
      return true;
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to save your preset.")));
      return false;
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch, preset, refresh, user]);

  const saveInventoryState = React.useCallback(async () => {
    if (!user || !preset.id || !inventoryInput.trim()) {
      return;
    }

    dispatch(appSlice.actions.setBusyAction("inventory"));
    dispatch(appSlice.actions.setError(null));

    try {
      await parseInventory(inventoryInput.trim(), preset.id);
      inventoryEditedRef.current = false;
      await refresh();
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to parse current ingredients.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch, inventoryInput, preset.id, refresh, user]);

  const addRecipe = React.useCallback(async (recipeId: string) => {
    if (!draft) {
      return;
    }

    dispatch(appSlice.actions.setBusyAction(`add:${recipeId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await addRecipeToDraft(draft.id, recipeId, selectedRecipes.length + 1);
      await refresh();
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to add the recipe.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch, draft, refresh, selectedRecipes.length]);

  const removeRecipe = React.useCallback(async (recipeId: string) => {
    if (!draft) {
      return;
    }

    dispatch(appSlice.actions.setBusyAction(`remove:${recipeId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await removeRecipeFromDraft(draft.id, recipeId);
      await refresh();
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to remove the recipe.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch, draft, refresh]);

  const reportRecipe = React.useCallback(async (recipeId: string) => {
    dispatch(appSlice.actions.setBusyAction(`report:${recipeId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await reportRecipeSource(recipeId);
      dispatch(appSlice.actions.addReportedRecipeId(recipeId));
      dispatch(appSlice.actions.setSourceReportCount(sourceReportCount + 1));
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to report the recipe source.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch, sourceReportCount]);

  const completePlanAction = React.useCallback(async () => {
    if (!draft) {
      return "failed" as CompletionResult;
    }

    dispatch(appSlice.actions.setBusyAction("complete"));
    dispatch(appSlice.actions.setError(null));

    try {
      await requestPlanCompletion(draft.id, inventorySnapshot?.id ?? null);
      await refresh();
      return "completed" as CompletionResult;
    } catch (nextError) {
      const maybeCode = (nextError as Error & { code?: string }).code;
      if (maybeCode === "premium_required" || `${nextError}`.includes("premium_required")) {
        return "premium_required" as CompletionResult;
      }

      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to finish the plan.")));
      return "failed" as CompletionResult;
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [dispatch, draft, inventorySnapshot?.id, refresh]);

  const startPlanAction = React.useCallback(async () => {
    if (!currentPlan?.finishedPlan.id) {
      return;
    }

    dispatch(appSlice.actions.setBusyAction("start"));
    dispatch(appSlice.actions.setError(null));

    try {
      await startPlan(currentPlan.finishedPlan.id);
      await refresh();
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to start the plan.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [currentPlan?.finishedPlan.id, dispatch, refresh]);

  const toggleTaskAction = React.useCallback(async (taskId: string) => {
    const completed = currentPlan?.completedTaskIds.includes(taskId) ?? false;

    dispatch(appSlice.actions.setBusyAction(`task:${taskId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await toggleTask(taskId, !completed);
      await refresh();
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to update the task.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [currentPlan?.completedTaskIds, dispatch, refresh]);

  const finishPlanEarlyAction = React.useCallback(async () => {
    if (!currentPlan?.finishedPlan.id) {
      return;
    }

    dispatch(appSlice.actions.setBusyAction("archive"));
    dispatch(appSlice.actions.setError(null));

    try {
      await archivePlan(currentPlan.finishedPlan.id);
      await refresh();
    } catch (nextError) {
      dispatch(appSlice.actions.setError(asErrorMessage(nextError, "Unable to archive the active plan.")));
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [currentPlan?.finishedPlan.id, dispatch, refresh]);

  const getRecipeById = React.useCallback(
    async (recipeId: string) => {
      const recommendationMap = new Map(recommendations.map((recipe) => [recipe.id, recipe]));
      return fetchRecipeById(recipeId, preset, selectedRecipes, inventorySnapshot, recommendationMap);
    },
    [inventorySnapshot, preset, recommendations, selectedRecipes]
  );

  const premiumSummary = React.useMemo(() => toPremiumSummary(entitlement), [entitlement]);
  const completedTaskIds = React.useMemo(() => currentPlan?.completedTaskIds ?? [], [currentPlan?.completedTaskIds]);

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
      isSignedIn: Boolean(user),
      premium: premiumSummary.premium,
      revenueCatConfigured,
      preset,
      recommendations,
      reportedRecipeIds,
      selectedRecipeIds: draft?.selectedRecipeIds ?? [],
      selectedRecipes,
      sourceReportCount,
      user,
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
        dispatch(appSlice.actions.patchPreset({ eaterCount: Math.max(1, count) }));
      },
      setInventoryInput(value) {
        inventoryEditedRef.current = true;
        dispatch(appSlice.actions.setInventoryInput(value));
      },
      setTargetRecipeCount(count) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ targetRecipeCount: Math.max(1, count) }));
      },
      signInAsGuest,
      signInWithGoogle,
      signOut,
      startPlan: startPlanAction,
      toggleBaselineItem(item) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ baselineItems: toggleListItem(preset.baselineItems, item) }));
      },
      toggleCuisine(tag) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ cuisines: toggleListItem(preset.cuisines, tag) }));
      },
      toggleDietaryTag(tag) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ dietaryTags: toggleListItem(preset.dietaryTags, tag) }));
      },
      toggleEquipment(item) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ equipment: toggleListItem(preset.equipment, item) }));
      },
      toggleGoalTag(tag) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ goalTags: toggleListItem(preset.goalTags, tag) }));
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
      dispatch,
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
      signInAsGuest,
      signInWithGoogle,
      signOut,
      sourceReportCount,
      startPlanAction,
      toggleTaskAction,
      user
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={appStore}>
      <AppStateProviderInner>{children}</AppStateProviderInner>
    </Provider>
  );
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
