import { router, Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { Metric, OnboardingProgress, PrimaryButton, ScreenHeader, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function FinalizePresetRoute() {
  const { error, isBusy, preset, savePreset, signInWithGoogle, user } = useAppState();
  const isGuest = !user || Boolean((user as typeof user & { is_anonymous?: boolean }).is_anonymous || user.app_metadata?.provider === "anonymous");
  const [pendingSaveAfterSignin, setPendingSaveAfterSignin] = React.useState(false);
  const needsPerson = preset.householdMembers.length === 0;

  React.useEffect(() => {
    if (!pendingSaveAfterSignin || !user) {
      return;
    }

    setPendingSaveAfterSignin(false);
    void (async () => {
      if (needsPerson) {
        router.push("/onboarding/household");
        return;
      }

      const saved = await savePreset();
      if (saved) {
        router.replace("/planner");
      }
    })();
  }, [needsPerson, pendingSaveAfterSignin, savePreset, user]);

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

      <ScreenHeader title="Finalize Your Preset" body="This reusable setup controls how ZeroShelf shapes recommendations before you pick recipes." />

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
          <Metric label="People" value={`${preset.householdMembers.length}`} accent />
        </View>

        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Filters: {preset.cuisines.length > 0 ? preset.cuisines.join(", ") : "no cuisine filters"} | Max prep{" "}
          {preset.maxPrepMinutes} min
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Meals: {preset.mealTargets.breakfast.meals} breakfast, {preset.mealTargets.lunch.meals} lunch,{" "}
          {preset.mealTargets.dinner.meals} dinner.
        </Text>
        {needsPerson ? (
          <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
            Add at least one person before saving this setup.
          </Text>
        ) : null}
      </SectionCard>

      <PrimaryButton
        label={isBusy ? "Working..." : isGuest ? "Create Account & Save Setup" : "Save Setup & Start Selecting"}
        onPress={() => {
          void (async () => {
            if (isGuest) {
              setPendingSaveAfterSignin(true);
              const signedIn = await signInWithGoogle();
              if (!signedIn) {
                setPendingSaveAfterSignin(false);
              }
              return;
            }

            if (needsPerson) {
              router.push("/onboarding/household");
              return;
            }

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
