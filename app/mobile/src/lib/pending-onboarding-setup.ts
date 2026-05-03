import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PlannerPresetState } from "@/lib/api";

type PendingOnboardingSetup = {
  createdAt: string;
  preset: PlannerPresetState;
};

const STORAGE_KEY = "zeroshelf.pendingOnboardingSetup.v1";

export async function savePendingOnboardingSetup(preset: PlannerPresetState) {
  const payload: PendingOnboardingSetup = {
    createdAt: new Date().toISOString(),
    preset
  };

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export async function readPendingOnboardingSetup() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PendingOnboardingSetup>;
    if (!parsed || typeof parsed !== "object" || !parsed.preset) {
      return null;
    }

    return parsed as PendingOnboardingSetup;
  } catch {
    return null;
  }
}

export async function clearPendingOnboardingSetup() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
