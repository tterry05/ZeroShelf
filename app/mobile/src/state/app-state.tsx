import type {
  ArchivedPlanSummary,
  FinishedPlan,
  Recipe,
  RecipeGoalTag
} from "@zeroshelf/shared";
import { configureStore, createSlice, type Middleware, type PayloadAction } from "@reduxjs/toolkit";
import * as Linking from "expo-linking";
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
  fetchOnboardingOptions,
  fetchRecipeById,
  fetchRecommendations,
  fetchSourceReportCount,
  InventorySnapshotState,
  OnboardingOptions,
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
import { parseAuthRedirectUrl } from "@/lib/auth-url";
import { createHouseholdMember, estimateHouseholdCalories, formatHouseholdMemberLabel } from "@/lib/household-estimates";
import type { AgentTraceContext } from "@/lib/agent-logger";
import {
  createTraceContext,
  logAgentEvent,
  logFallbackEvent,
  reportRuntimeIssue,
  runTraceStep,
  setAgentLoggingEnabled
} from "@/lib/agent-logger";
import { cuisineOptions, defaultPreset, dietaryOptions, recipeGoalOptions } from "@/lib/defaults";
import { revenueCatConfigured, supabase } from "@/lib/supabase";

type CompletionResult = "completed" | "premium_required" | "failed";
type EmailAuthResult = {
  accountAlreadyExists: boolean;
  signedIn: boolean;
  verificationSent: boolean;
};

type InventoryAttachment = {
  base64: string;
  kind: "image" | "video";
  mimeType: string;
  name: string | null;
  uri: string;
};

type AppStateValue = {
  archivedPlans: ArchivedPlanSummary[];
  authReady: boolean;
  completedTaskIds: string[];
  currentPlan: CurrentPlanBundle | null;
  draft: DraftState | null;
  error: string | null;
  freePlanUsed: boolean;
  inventoryInput: string;
  inventoryAttachment: InventoryAttachment | null;
  inventorySnapshot: InventorySnapshotState | null;
  isBusy: boolean;
  isRefreshing: boolean;
  isSignedIn: boolean;
  premium: boolean;
  revenueCatConfigured: boolean;
  onboardingOptions: OnboardingOptions;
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
  saveInventory: () => Promise<boolean>;
  savePreset: () => Promise<boolean>;
  addHouseholdMember: (
    member?: Partial<PlannerPresetState["householdMembers"][number]>
  ) => void;
  duplicateHouseholdMember: (memberId: string) => void;
  removeHouseholdMember: (memberId: string) => void;
  setEaterCount: (count: number) => void;
  setHorizonWeeks: (weeks: number) => void;
  setInventoryInput: (value: string) => void;
  setInventoryAttachment: (value: InventoryAttachment | null) => void;
  setMealTarget: (
    meal: keyof PlannerPresetState["mealTargets"],
    field: keyof PlannerPresetState["mealTargets"]["breakfast"],
    value: number
  ) => void;
  setMaxPrepMinutes: (minutes: number) => void;
  setTargetRecipeCount: (count: number) => void;
  updateHouseholdMember: (
    memberId: string,
    patch: Partial<PlannerPresetState["householdMembers"][number]>
  ) => void;
  signInWithEmailPassword: (email: string, password: string) => Promise<boolean>;
  signInAsGuest: () => Promise<boolean>;
  signUpWithEmailPassword: (email: string, password: string) => Promise<EmailAuthResult>;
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
  inventoryAttachment: InventoryAttachment | null;
  inventorySnapshot: InventorySnapshotState | null;
  isRefreshing: boolean;
  onboardingOptions: OnboardingOptions;
  preset: PlannerPresetState;
  recommendations: Recipe[];
  reportedRecipeIds: string[];
  selectedRecipes: Recipe[];
  sourceReportCount: number;
  user: User | null;
};

const AppStateContext = React.createContext<AppStateValue | null>(null);

function summarizeForLog(value: unknown, depth = 0): unknown {
  if (value == null || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return value.length > 180 ? `${value.slice(0, 177)}...` : value;
  }

  if (Array.isArray(value)) {
    if (depth >= 1) {
      return {
        kind: "array",
        length: value.length
      };
    }

    return value.slice(0, 5).map((item) => summarizeForLog(item, depth + 1));
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);

    if (depth >= 1) {
      return {
        kind: "object",
        keys: keys.slice(0, 10)
      };
    }

    return Object.fromEntries(keys.slice(0, 12).map((key) => [key, summarizeForLog(record[key], depth + 1)]));
  }

  return String(value);
}

function summarizeState(state: AppStateSlice) {
  return {
    archivedPlanCount: state.archivedPlans.length,
    authReady: state.authReady,
    busyAction: state.busyAction,
    currentPlanId: state.currentPlan?.finishedPlan.id ?? null,
    currentPlanStatus: state.currentPlan?.status ?? null,
    draftId: state.draft?.id ?? null,
    error: state.error,
    inventoryAttachmentKind: state.inventoryAttachment?.kind ?? null,
    inventoryAttachmentName: state.inventoryAttachment?.name ?? null,
    inventorySnapshotId: state.inventorySnapshot?.id ?? null,
    isRefreshing: state.isRefreshing,
    presetId: state.preset.id,
    recommendationCount: state.recommendations.length,
    reportedRecipeCount: state.reportedRecipeIds.length,
    selectedRecipeCount: state.selectedRecipes.length,
    sourceReportCount: state.sourceReportCount,
    userId: state.user?.id ?? null
  };
}

function getAuthRedirectUri() {
  return Linking.createURL("auth/callback");
}

function toggleListItem<T extends string>(items: T[], value: T) {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value];
}

function getGuestLabel(user: User | null) {
  if (!user) {
    return "Guest User";
  }

  if (isAnonymousUser(user)) {
    return "Guest User";
  }

  return user.email ?? "Signed In User";
}

function isAnonymousUser(user: User | null) {
  return Boolean(user && ((user as User & { is_anonymous?: boolean }).is_anonymous || user.app_metadata?.provider === "anonymous"));
}

async function createSessionFromUrl(url: string) {
  const { accessToken, code, error, errorCode, errorDescription, refreshToken } = parseAuthRedirectUrl(url);

  if (errorCode || error || errorDescription) {
    throw new Error(errorDescription ?? errorCode ?? error ?? "Unable to finish authentication.");
  }

  // Handle PKCE Auth flow (default in Supabase v2)
  if (code) {
    const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      throw exchangeError;
    }
    return data.session;
  }

  // Handle Implicit Auth flow (legacy)
  if (!accessToken || !refreshToken) {
    return null;
  }

  const { data, error: sessionError } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken
  });

  if (sessionError) {
    throw sessionError;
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
    householdMembers: defaultPreset.householdMembers.map((member) => ({ ...member })),
    mealTargets: {
      breakfast: { ...defaultPreset.mealTargets.breakfast },
      lunch: { ...defaultPreset.mealTargets.lunch },
      dinner: { ...defaultPreset.mealTargets.dinner }
    },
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
  inventoryAttachment: null,
  inventorySnapshot: null,
  isRefreshing: false,
  onboardingOptions: {
    cuisines: [...cuisineOptions],
    dietaryTags: [...dietaryOptions],
    goalTags: recipeGoalOptions.map((option) => option.id)
  },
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
      state.inventoryAttachment = null;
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
    setInventoryAttachment(state, action: PayloadAction<InventoryAttachment | null>) {
      state.inventoryAttachment = action.payload;
    },
    setInventorySnapshot(state, action: PayloadAction<InventorySnapshotState | null>) {
      state.inventorySnapshot = action.payload;
    },
    setIsRefreshing(state, action: PayloadAction<boolean>) {
      state.isRefreshing = action.payload;
    },
    setOnboardingOptions(state, action: PayloadAction<OnboardingOptions>) {
      state.onboardingOptions = action.payload;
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

const agentReduxMiddleware: Middleware = (middlewareApi) => (next) => (action) => {
  const previous = summarizeState((middlewareApi.getState() as { appState: AppStateSlice }).appState);
  const result = next(action);
  const nextState = summarizeState((middlewareApi.getState() as { appState: AppStateSlice }).appState);
  const typedAction = action as { payload?: unknown; type?: string };

  logAgentEvent({
    actionKey: typedAction.type ?? "unknown",
    eventName: "redux_dispatch",
    payload: {
      next: nextState,
      payload: summarizeForLog(typedAction.payload),
      previous
    },
    source: "redux",
    stage: "state",
    status: "info"
  });

  if (typedAction.type === appSlice.actions.setError.type && typeof typedAction.payload === "string" && typedAction.payload) {
    reportRuntimeIssue({
      issueType: "ui_error_state",
      message: typedAction.payload,
      payload: {
        next: nextState
      },
      severity: "error",
      source: "redux",
      title: "UI error state updated"
    });
  }

  return result;
};

const appStore = configureStore({
  reducer: {
    appState: appSlice.reducer
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false
    }).concat(agentReduxMiddleware)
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
    inventoryAttachment,
    inventoryInput,
    inventorySnapshot,
    isRefreshing,
    onboardingOptions,
    preset,
    recommendations,
    reportedRecipeIds,
    selectedRecipes,
    sourceReportCount,
    user
  } = useSelector((state: RootState) => state.appState);
  const inventoryEditedRef = React.useRef(false);
  const presetDirtyRef = React.useRef(false);

  const normalizeOnboardingOptions = React.useCallback((options: OnboardingOptions) => {
    return {
      cuisines: options.cuisines.length > 0 ? options.cuisines : [...cuisineOptions],
      dietaryTags: options.dietaryTags.length > 0 ? options.dietaryTags : [...dietaryOptions],
      goalTags: options.goalTags.length > 0 ? options.goalTags : recipeGoalOptions.map((option) => option.id)
    } satisfies OnboardingOptions;
  }, []);

  const applyActionError = React.useCallback(
    (trace: AgentTraceContext | undefined, errorValue: unknown, fallback: string, issueType: string) => {
      const message = asErrorMessage(errorValue, fallback);
      dispatch(appSlice.actions.setError(message));
      reportRuntimeIssue({
        error: errorValue,
        issueType,
        message,
        payload: {
          fallback
        },
        source: "ui.action",
        title: fallback,
        traceId: trace?.traceId ?? null
      });
    },
    [dispatch]
  );

  const resetAppState = React.useCallback(() => {
    dispatch(appSlice.actions.resetWorkspaceState());
    presetDirtyRef.current = false;
    inventoryEditedRef.current = false;
  }, [dispatch]);

  const clearError = React.useCallback(() => {
    dispatch(appSlice.actions.clearError());
  }, [dispatch]);

  const refresh = React.useCallback(async (trace?: AgentTraceContext) => {
    if (!user) {
      logFallbackEvent({
        eventName: "refresh_without_user",
        fallback: {
          reason: "no_user",
          resetWorkspaceState: true
        },
        source: "ui.action",
        trace
      });
      resetAppState();
      return;
    }

    dispatch(appSlice.actions.setIsRefreshing(true));
    dispatch(appSlice.actions.setError(null));

    try {
      const activeTrace = trace ?? createTraceContext("app.refresh", "ui.action", { userId: user.id });
      const [entitlementRow, onboardingOptionRows, latestPreset, latestInventory] = await Promise.all([
        ensureUserEntitlement(activeTrace),
        fetchOnboardingOptions(activeTrace),
        fetchLatestPreset(activeTrace),
        fetchLatestInventorySnapshot(activeTrace)
      ]);

      dispatch(appSlice.actions.setEntitlement(entitlementRow));
      dispatch(appSlice.actions.setOnboardingOptions(normalizeOnboardingOptions(onboardingOptionRows)));

      if (!latestPreset) {
        if (!presetDirtyRef.current) {
          dispatch(appSlice.actions.setPreset(resetPreset()));
        }
        dispatch(appSlice.actions.clearPlanningData());
        dispatch(appSlice.actions.setInventorySnapshot(latestInventory));
        if (!inventoryEditedRef.current) {
          dispatch(appSlice.actions.setInventoryInput(latestInventory?.rawInputText ?? ""));
        }
        logFallbackEvent({
          eventName: "refresh_no_preset",
          fallback: {
            clearPlanningData: true,
            inventoryPreserved: true,
            presetReset: !presetDirtyRef.current
          },
          source: "ui.action",
          trace: activeTrace
        });
        return;
      }

      if (!presetDirtyRef.current) {
        dispatch(appSlice.actions.setPreset(clonePreset(latestPreset)));
      }

      const draftId = await ensureActiveDraft(latestPreset.id as string, latestPreset.targetRecipeCount, activeTrace);

      const activeDraft = await fetchDraft(draftId, activeTrace);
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
        logFallbackEvent({
          eventName: "refresh_no_active_draft",
          fallback: {
            clearedCollections: true,
            draftId
          },
          source: "ui.action",
          trace: activeTrace
        });
        return;
      }

      const draftRecipes = await fetchDraftRecipes(activeDraft, latestPreset, latestInventory);
      dispatch(appSlice.actions.setSelectedRecipes(draftRecipes));

      const [recommendationsResult, currentPlanResult, archivedPlansResult, sourceReportCountResult] = await Promise.allSettled([
        fetchRecommendations(activeDraft, latestPreset, latestInventory, draftRecipes, activeTrace),
        fetchCurrentPlan(latestPreset, latestInventory, activeTrace),
        fetchArchivedPlans(activeTrace),
        fetchSourceReportCount(activeTrace)
      ]);

      if (recommendationsResult.status === "fulfilled") {
        dispatch(appSlice.actions.setRecommendations(recommendationsResult.value));
      } else {
        dispatch(appSlice.actions.setRecommendations([]));
        logFallbackEvent({
          eventName: "refresh_recommendations_fallback",
          fallback: {
            reason: asErrorMessage(recommendationsResult.reason, "recommendations_failed"),
            value: []
          },
          source: "ui.action",
          trace: activeTrace
        });
      }

      if (currentPlanResult.status === "fulfilled") {
        dispatch(appSlice.actions.setCurrentPlan(currentPlanResult.value));
      } else {
        dispatch(appSlice.actions.setCurrentPlan(null));
        logFallbackEvent({
          eventName: "refresh_current_plan_fallback",
          fallback: {
            reason: asErrorMessage(currentPlanResult.reason, "current_plan_failed"),
            value: null
          },
          source: "ui.action",
          trace: activeTrace
        });
      }

      if (archivedPlansResult.status === "fulfilled") {
        dispatch(appSlice.actions.setArchivedPlans(archivedPlansResult.value));
      } else {
        dispatch(appSlice.actions.setArchivedPlans([]));
        logFallbackEvent({
          eventName: "refresh_archived_plans_fallback",
          fallback: {
            reason: asErrorMessage(archivedPlansResult.reason, "archived_plans_failed"),
            value: []
          },
          source: "ui.action",
          trace: activeTrace
        });
      }

      if (sourceReportCountResult.status === "fulfilled") {
        dispatch(appSlice.actions.setSourceReportCount(sourceReportCountResult.value));
      } else {
        dispatch(appSlice.actions.setSourceReportCount(0));
        logFallbackEvent({
          eventName: "refresh_source_report_count_fallback",
          fallback: {
            reason: asErrorMessage(sourceReportCountResult.reason, "source_report_count_failed"),
            value: 0
          },
          source: "ui.action",
          trace: activeTrace
        });
      }
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to refresh ZeroShelf data.", "app_refresh_failed");
    } finally {
      dispatch(appSlice.actions.setIsRefreshing(false));
    }
  }, [applyActionError, dispatch, normalizeOnboardingOptions, resetAppState, user]);

  React.useEffect(() => {
    setAgentLoggingEnabled(Boolean(user && !isAnonymousUser(user)));
  }, [user]);

  React.useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) {
        return;
      }

      if (sessionError) {
        dispatch(appSlice.actions.setError(sessionError.message));
      }

      logAgentEvent({
        actionKey: "auth_bootstrap",
        eventName: "auth_bootstrap_session",
        payload: {
          hasSession: Boolean(data.session),
          userId: data.session?.user?.id ?? null
        },
        source: "auth",
        stage: "bootstrap",
        status: sessionError ? "failed" : "info"
      });

      if (isAnonymousUser(data.session?.user ?? null)) {
        void supabase.auth.signOut();
        resetAppState();
        dispatch(appSlice.actions.setUser(null));
        dispatch(appSlice.actions.setAuthReady(true));
        return;
      }

      dispatch(appSlice.actions.setUser(data.session?.user ?? null));
      dispatch(appSlice.actions.setAuthReady(true));
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      logAgentEvent({
        actionKey: "auth_state_change",
        eventName: "auth_state_change",
        payload: {
          event,
          userId: nextSession?.user?.id ?? null
        },
        source: "auth",
        stage: "session",
        status: "info"
      });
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
  }, [dispatch, resetAppState]);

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
    const trace = createTraceContext("auth.sign_in_guest", "ui.action");
    dispatch(appSlice.actions.setBusyAction("auth"));
    dispatch(appSlice.actions.setError(null));
    setAgentLoggingEnabled(false);

    try {
      await runTraceStep(
        {
          eventName: "start_guest_flow",
          source: "auth",
          stage: "session",
          trace
        },
        async () => {
          if (user) {
            const { error: signOutError } = await supabase.auth.signOut();
            if (signOutError) {
              throw signOutError;
            }
          }
        }
      );
      resetAppState();
      dispatch(appSlice.actions.setUser(null));
      dispatch(appSlice.actions.setAuthReady(true));
      setAgentLoggingEnabled(false);
      return true;
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to start a guest session.", "sign_in_guest_failed");
      return false;
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, resetAppState, user]);

  const signInWithEmailPassword = React.useCallback(
    async (email: string, password: string) => {
      const trace = createTraceContext("auth.sign_in_email_password", "ui.action");
      dispatch(appSlice.actions.setBusyAction("auth"));
      dispatch(appSlice.actions.setError(null));

      try {
        const signedIn = await runTraceStep(
          {
            eventName: "sign_in_email_password",
            source: "auth",
            stage: "password",
            trace
          },
          async () => {
            const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
            if (signInError) {
              throw signInError;
            }

            return Boolean(data.session);
          }
        );

        return Boolean(signedIn);
      } catch (nextError) {
        applyActionError(trace, nextError, "Unable to sign in with email and password.", "sign_in_email_password_failed");
        return false;
      } finally {
        dispatch(appSlice.actions.setBusyAction(null));
      }
    },
    [applyActionError, dispatch]
  );

  const signUpWithEmailPassword = React.useCallback(
    async (email: string, password: string) => {
      const trace = createTraceContext("auth.sign_up_email_password", "ui.action");
      dispatch(appSlice.actions.setBusyAction("auth"));
      dispatch(appSlice.actions.setError(null));

      try {
        const result = await runTraceStep(
          {
            eventName: "sign_up_email_password",
            source: "auth",
            stage: "password",
            trace
          },
          async () => {
            const redirectTo = getAuthRedirectUri();
            const { data, error: signUpError } = await supabase.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo: redirectTo
              }
            });

            if (signUpError) {
              throw signUpError;
            }

            return {
              accountAlreadyExists: false,
              signedIn: Boolean(data.session),
              verificationSent: !data.session
            } satisfies EmailAuthResult;
          }
        );

        return result;
      } catch (nextError) {
        const message = asErrorMessage(nextError, "Unable to create an email and password account.");
        const alreadyRegistered = /already registered|already exists|email.*taken/i.test(message);

        if (alreadyRegistered) {
          try {
            const { error: resendError } = await supabase.auth.resend({
              type: "signup",
              email,
              options: {
                emailRedirectTo: getAuthRedirectUri()
              }
            });

            if (!resendError) {
              return {
                accountAlreadyExists: true,
                signedIn: false,
                verificationSent: true
              };
            }
          } catch (resendNextError) {
            applyActionError(trace, resendNextError, "Unable to resend the verification email.", "resend_verification_failed");
            return {
              accountAlreadyExists: true,
              signedIn: false,
              verificationSent: false
            };
          }
        }

        applyActionError(trace, nextError, "Unable to create an email and password account.", "sign_up_email_password_failed");
        return {
          accountAlreadyExists: alreadyRegistered,
          signedIn: false,
          verificationSent: false
        };
      } finally {
        dispatch(appSlice.actions.setBusyAction(null));
      }
    },
    [applyActionError, dispatch]
  );

  const signOut = React.useCallback(async () => {
    const trace = createTraceContext("auth.sign_out", "ui.action", { userId: user?.id ?? null });
    dispatch(appSlice.actions.setBusyAction("signout"));
    dispatch(appSlice.actions.setError(null));

    try {
      await runTraceStep(
        {
          eventName: "sign_out",
          source: "auth",
          stage: "session",
          trace
        },
        async () => {
          const { error: signOutError } = await supabase.auth.signOut();
          if (signOutError) {
            throw signOutError;
          }
        }
      );
      resetAppState();
      dispatch(appSlice.actions.setUser(null));
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to sign out.", "sign_out_failed");
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, resetAppState, user?.id]);

  const savePresetState = React.useCallback(async () => {
    if (!user) {
      return false;
    }

    const trace = createTraceContext("preset.save", "ui.action", { presetId: preset.id });
    dispatch(appSlice.actions.setBusyAction("preset"));
    dispatch(appSlice.actions.setError(null));

    try {
      const result = await savePreset(preset, trace);
      presetDirtyRef.current = false;
      dispatch(appSlice.actions.patchPreset({ id: result.presetId }));
      await refresh(trace);
      return true;
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to save your preset.", "save_preset_failed");
      return false;
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, preset, refresh, user]);

  const saveInventoryState = React.useCallback(async () => {
    if (!user || (!inventoryInput.trim() && !inventoryAttachment)) {
      return false;
    }

    const trace = createTraceContext("inventory.parse", "ui.action", {
      inventoryTextLength: inventoryInput.trim().length,
      hasAttachment: Boolean(inventoryAttachment),
      presetId: preset.id
    });
    dispatch(appSlice.actions.setBusyAction("inventory"));
    dispatch(appSlice.actions.setError(null));

    try {
      await parseInventory(
        {
          rawText: inventoryInput.trim(),
          attachment: inventoryAttachment
        },
        trace
      );
      inventoryEditedRef.current = false;
      dispatch(appSlice.actions.setInventoryAttachment(null));
      await refresh(trace);
      return true;
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to parse current ingredients.", "parse_inventory_failed");
      return false;
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, inventoryAttachment, inventoryInput, preset.id, refresh, user]);

  const addRecipe = React.useCallback(async (recipeId: string) => {
    if (!draft) {
      return;
    }

    const trace = createTraceContext("draft.add_recipe", "ui.action", {
      draftId: draft.id,
      recipeId
    });
    dispatch(appSlice.actions.setBusyAction(`add:${recipeId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await addRecipeToDraft(draft.id, recipeId, selectedRecipes.length + 1);
      await refresh(trace);
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to add the recipe.", "add_recipe_failed");
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, draft, refresh, selectedRecipes.length]);

  const removeRecipe = React.useCallback(async (recipeId: string) => {
    if (!draft) {
      return;
    }

    const trace = createTraceContext("draft.remove_recipe", "ui.action", {
      draftId: draft.id,
      recipeId
    });
    dispatch(appSlice.actions.setBusyAction(`remove:${recipeId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await removeRecipeFromDraft(draft.id, recipeId);
      await refresh(trace);
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to remove the recipe.", "remove_recipe_failed");
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, draft, refresh]);

  const reportRecipe = React.useCallback(async (recipeId: string) => {
    const trace = createTraceContext("recipe.report_source", "ui.action", { recipeId });
    dispatch(appSlice.actions.setBusyAction(`report:${recipeId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await reportRecipeSource(recipeId, trace);
      dispatch(appSlice.actions.addReportedRecipeId(recipeId));
      dispatch(appSlice.actions.setSourceReportCount(sourceReportCount + 1));
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to report the recipe source.", "report_recipe_source_failed");
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, sourceReportCount]);

  const completePlanAction = React.useCallback(async () => {
    if (!draft) {
      return "failed" as CompletionResult;
    }

    const trace = createTraceContext("plan.complete", "ui.action", {
      draftId: draft.id,
      inventorySnapshotId: inventorySnapshot?.id ?? null
    });
    dispatch(appSlice.actions.setBusyAction("complete"));
    dispatch(appSlice.actions.setError(null));

    try {
      await requestPlanCompletion(draft.id, inventorySnapshot?.id ?? null, trace);
      await refresh(trace);
      return "completed" as CompletionResult;
    } catch (nextError) {
      const maybeCode = (nextError as Error & { code?: string }).code;
      if (maybeCode === "premium_required" || `${nextError}`.includes("premium_required")) {
        logFallbackEvent({
          eventName: "plan_complete_premium_required",
          fallback: {
            code: maybeCode ?? "premium_required"
          },
          source: "ui.action",
          trace
        });
        return "premium_required" as CompletionResult;
      }

      applyActionError(trace, nextError, "Unable to finish the plan.", "complete_plan_failed");
      return "failed" as CompletionResult;
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, dispatch, draft, inventorySnapshot?.id, refresh]);

  const startPlanAction = React.useCallback(async () => {
    if (!currentPlan?.finishedPlan.id) {
      return;
    }

    const trace = createTraceContext("plan.start", "ui.action", {
      planId: currentPlan.finishedPlan.id
    });
    dispatch(appSlice.actions.setBusyAction("start"));
    dispatch(appSlice.actions.setError(null));

    try {
      await startPlan(currentPlan.finishedPlan.id, trace);
      await refresh(trace);
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to start the plan.", "start_plan_failed");
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, currentPlan?.finishedPlan.id, dispatch, refresh]);

  const toggleTaskAction = React.useCallback(async (taskId: string) => {
    const completed = currentPlan?.completedTaskIds.includes(taskId) ?? false;
    const trace = createTraceContext("plan.toggle_task", "ui.action", {
      completed,
      taskId
    });

    dispatch(appSlice.actions.setBusyAction(`task:${taskId}`));
    dispatch(appSlice.actions.setError(null));

    try {
      await toggleTask(taskId, !completed, trace);
      await refresh(trace);
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to update the task.", "toggle_task_failed");
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, currentPlan?.completedTaskIds, dispatch, refresh]);

  const finishPlanEarlyAction = React.useCallback(async () => {
    if (!currentPlan?.finishedPlan.id) {
      return;
    }

    const trace = createTraceContext("plan.archive", "ui.action", {
      planId: currentPlan.finishedPlan.id
    });
    dispatch(appSlice.actions.setBusyAction("archive"));
    dispatch(appSlice.actions.setError(null));

    try {
      await archivePlan(currentPlan.finishedPlan.id, trace);
      await refresh(trace);
    } catch (nextError) {
      applyActionError(trace, nextError, "Unable to archive the active plan.", "archive_plan_failed");
    } finally {
      dispatch(appSlice.actions.setBusyAction(null));
    }
  }, [applyActionError, currentPlan?.finishedPlan.id, dispatch, refresh]);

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
      inventoryAttachment,
      inventoryInput,
      inventorySnapshot,
      isBusy: busyAction !== null,
      isRefreshing,
      isSignedIn: Boolean(user),
      premium: premiumSummary.premium,
      revenueCatConfigured,
      onboardingOptions,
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
      addHouseholdMember(memberOverrides = {}) {
        presetDirtyRef.current = true;
        const nextIndex = preset.householdMembers.length + 1;
        const nextMember = createHouseholdMember(memberOverrides, nextIndex);
        dispatch(
          appSlice.actions.patchPreset({
            householdMembers: [...preset.householdMembers, nextMember],
            eaterCount: preset.householdMembers.length + 1
          })
        );
      },
      addRecipe,
      clearError,
      completePlan: completePlanAction,
      finishPlanEarly: finishPlanEarlyAction,
      refresh,
      removeRecipe,
      reportRecipeSource: reportRecipe,
      saveInventory: saveInventoryState,
      savePreset: savePresetState,
      removeHouseholdMember(memberId) {
        presetDirtyRef.current = true;
        const nextMembers = preset.householdMembers.filter((member) => member.id !== memberId);
        dispatch(
          appSlice.actions.patchPreset({
            householdMembers: nextMembers,
            eaterCount: Math.max(1, nextMembers.length)
          })
        );
      },
      setEaterCount(count) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ eaterCount: Math.max(1, count) }));
      },
      setHorizonWeeks(weeks) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ horizonDays: Math.max(1, Math.min(4, weeks)) * 7 }));
      },
      setInventoryInput(value) {
        inventoryEditedRef.current = true;
        dispatch(appSlice.actions.setInventoryInput(value));
      },
      setInventoryAttachment(value) {
        inventoryEditedRef.current = true;
        dispatch(appSlice.actions.setInventoryAttachment(value));
      },
      setMealTarget(meal, field, value) {
        presetDirtyRef.current = true;
        const currentTarget = preset.mealTargets[meal];
        const nextTarget = {
          ...currentTarget,
          [field]: Math.max(0, value)
        };
        if (field === "meals") {
          nextTarget.recipes = nextTarget.meals <= 0 ? 0 : Math.max(1, Math.min(nextTarget.recipes, nextTarget.meals));
        } else {
          nextTarget.recipes = nextTarget.meals <= 0 ? 0 : Math.max(1, Math.min(nextTarget.recipes, nextTarget.meals));
        }
        const nextMealTargets = {
          ...preset.mealTargets,
          [meal]: nextTarget
        };
        const targetRecipeCount = Object.values(nextMealTargets).reduce((total, target) => total + target.recipes, 0);
        dispatch(appSlice.actions.patchPreset({ mealTargets: nextMealTargets, targetRecipeCount: Math.max(1, targetRecipeCount) }));
      },
      setMaxPrepMinutes(minutes) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ maxPrepMinutes: Math.max(10, Math.min(180, minutes)) }));
      },
      setTargetRecipeCount(count) {
        presetDirtyRef.current = true;
        dispatch(appSlice.actions.patchPreset({ targetRecipeCount: Math.max(1, count) }));
      },
      updateHouseholdMember(memberId, patch) {
        presetDirtyRef.current = true;
        dispatch(
          appSlice.actions.patchPreset({
            householdMembers: preset.householdMembers.map((member) =>
              member.id !== memberId
                ? member
                : (() => {
                    const nextMember = {
                      ...member,
                      ...patch
                    };

                    if (patch.targetDailyEnergyKcal == null) {
                      nextMember.targetDailyEnergyKcal = estimateHouseholdCalories({
                        ageGroup: nextMember.ageGroup,
                        sex: nextMember.sex,
                        appetiteLevel: nextMember.appetiteLevel
                      });
                    }

                    if (patch.label == null && patch.ageGroup != null && member.label.startsWith(member.ageGroup.charAt(0).toUpperCase())) {
                      nextMember.label = formatHouseholdMemberLabel({ ageGroup: nextMember.ageGroup }, preset.householdMembers.indexOf(member) + 1);
                    }

                    return nextMember;
                  })()
            )
          })
        );
      },
      duplicateHouseholdMember(memberId) {
        const sourceMember = preset.householdMembers.find((member) => member.id === memberId);
        if (!sourceMember) {
          return;
        }

        presetDirtyRef.current = true;
        const nextIndex = preset.householdMembers.length + 1;
        dispatch(
          appSlice.actions.patchPreset({
            householdMembers: [...preset.householdMembers, createHouseholdMember(sourceMember, nextIndex)],
            eaterCount: preset.householdMembers.length + 1
          })
        );
      },
      signInAsGuest,
      signInWithEmailPassword,
      signUpWithEmailPassword,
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
      inventoryAttachment,
      inventoryInput,
      inventorySnapshot,
      isRefreshing,
      onboardingOptions,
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
      signInWithEmailPassword,
      signUpWithEmailPassword,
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

export const __test__ = {
  appSlice,
  getGuestLabel,
  initialState,
  resetPreset,
  summarizeForLog,
  summarizeState,
  toggleListItem
};
