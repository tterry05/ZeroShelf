import { router, Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { Metric, OnboardingProgress, PrimaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function FinalizePresetRoute() {
  const { error, isBusy, preset, savePreset } = useAppState();

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Finalize Preset" }} />
      <OnboardingProgress currentStep={5} label="Preset" totalSteps={5} />

      <View style={{ gap: 8 }}>
        <Text selectable style={{ color: theme.colors.text, fontSize: 34, fontWeight: "800", letterSpacing: 0 }}>
          Finalize Your Preset
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 17, lineHeight: 25 }}>
          This reusable setup controls how ZeroShelf shapes recommendations before you pick recipes.
        </Text>
      </View>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
          PRESET DESIGNATION
        </Text>
        <Text selectable style={{ color: theme.colors.text, fontSize: 32, fontWeight: "700" }}>
          {preset.name}
        </Text>

        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Horizon" value={`${preset.horizonDays} days`} />
          <Metric label="Recipes" value={`${preset.targetRecipeCount}`} />
          <Metric label="Eaters" value={`${preset.eaterCount}`} accent />
        </View>

        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Filters: {preset.cuisines.length > 0 ? preset.cuisines.join(", ") : "no cuisine filters"} | Max prep{" "}
          {preset.maxPrepMinutes} min
        </Text>
      </SectionCard>

      <PrimaryButton
        label={isBusy ? "Saving Preset..." : "Create Account & Start Selecting"}
        onPress={() => {
          void (async () => {
            const saved = await savePreset();
            if (saved) {
              router.replace("/planner");
            }
          })();
        }}
        disabled={isBusy}
      />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
