import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { createClient, processLock } from "@supabase/supabase-js";
import "react-native-url-polyfill/auto";

import type { Database } from "@/lib/database.types";

type RuntimeEnvConfig = {
  supabaseUrl: string | null;
  supabasePublishableKey: string | null;
  revenueCatAppleApiKey: string | null;
  revenueCatGoogleApiKey: string | null;
  revenueCatEntitlementId: string | null;
};

function readManifestPublicEnv() {
  const expoConfigExtra = Constants.expoConfig?.extra;
  const manifestExtra = (Constants as typeof Constants & { manifest2?: { extra?: Record<string, unknown> } }).manifest2?.extra;
  const publicEnvSource = expoConfigExtra?.publicEnv ?? manifestExtra?.publicEnv;

  if (!publicEnvSource || typeof publicEnvSource !== "object") {
    return {} as Partial<RuntimeEnvConfig>;
  }

  const publicEnv = publicEnvSource as Record<string, unknown>;
  return {
    supabaseUrl: typeof publicEnv.supabaseUrl === "string" ? publicEnv.supabaseUrl : null,
    supabasePublishableKey:
      typeof publicEnv.supabasePublishableKey === "string" ? publicEnv.supabasePublishableKey : null,
    revenueCatAppleApiKey:
      typeof publicEnv.revenueCatAppleApiKey === "string" ? publicEnv.revenueCatAppleApiKey : null,
    revenueCatGoogleApiKey:
      typeof publicEnv.revenueCatGoogleApiKey === "string" ? publicEnv.revenueCatGoogleApiKey : null,
    revenueCatEntitlementId:
      typeof publicEnv.revenueCatEntitlementId === "string" ? publicEnv.revenueCatEntitlementId : null
  } satisfies Partial<RuntimeEnvConfig>;
}

function readRuntimeEnv(): RuntimeEnvConfig {
  const manifestEnv = readManifestPublicEnv();
  return {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? manifestEnv.supabaseUrl ?? null,
    supabasePublishableKey:
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? manifestEnv.supabasePublishableKey ?? null,
    revenueCatAppleApiKey:
      process.env.EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY ?? manifestEnv.revenueCatAppleApiKey ?? null,
    revenueCatGoogleApiKey:
      process.env.EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY ?? manifestEnv.revenueCatGoogleApiKey ?? null,
    revenueCatEntitlementId:
      process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID ?? manifestEnv.revenueCatEntitlementId ?? null
  };
}

const runtimeEnv = readRuntimeEnv();
const supabaseUrl = runtimeEnv.supabaseUrl;
const supabaseKey = runtimeEnv.supabasePublishableKey;
const isWeb = process.env.EXPO_OS === "web";

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
}

const ExpoSecureStoreAdapter = {
  getItem(key: string) {
    if (isWeb) {
      return AsyncStorage.getItem(key);
    }

    return SecureStore.getItemAsync(key);
  },
  removeItem(key: string) {
    if (isWeb) {
      return AsyncStorage.removeItem(key);
    }

    return SecureStore.deleteItemAsync(key);
  },
  setItem(key: string, value: string) {
    if (isWeb) {
      return AsyncStorage.setItem(key, value);
    }

    return SecureStore.setItemAsync(key, value);
  }
};

export const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock
  }
});

if (!isWeb) {
  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      supabase.auth.startAutoRefresh();
      return;
    }

    supabase.auth.stopAutoRefresh();
  });
}

export const revenueCatConfig = {
  appleApiKey: runtimeEnv.revenueCatAppleApiKey,
  googleApiKey: runtimeEnv.revenueCatGoogleApiKey,
  entitlementId: runtimeEnv.revenueCatEntitlementId ?? "premium"
};

export const revenueCatConfigured = Boolean(revenueCatConfig.appleApiKey || revenueCatConfig.googleApiKey);
