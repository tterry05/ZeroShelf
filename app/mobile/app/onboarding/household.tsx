import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Metric, OnboardingProgress, PrimaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

function Stepper({
  label,
  value,
  onDecrement,
  onIncrement
}: {
  label: string;
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
}) {
  return (
    <View style={{ gap: 10 }}>
      <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "700" }}>
        {label}
      </Text>
      <View
        style={{
          alignItems: "center",
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          flexDirection: "row",
          justifyContent: "space-between",
          overflow: "hidden"
        }}
      >
        <Pressable onPress={onDecrement} style={{ paddingHorizontal: 18, paddingVertical: 14 }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "700" }}>
            -
          </Text>
        </Pressable>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontVariant: ["tabular-nums"], fontWeight: "700" }}>
          {value}
        </Text>
        <Pressable onPress={onIncrement} style={{ paddingHorizontal: 18, paddingVertical: 14 }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "700" }}>
            +
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function HouseholdRoute() {
  const { error, preset, setEaterCount, setTargetRecipeCount } = useAppState();

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Household Setup" }} />
      <OnboardingProgress currentStep={2} label="Plan Size" totalSteps={5} />

      <View style={{ gap: 8 }}>
        <Text selectable style={{ color: theme.colors.text, fontSize: 34, fontWeight: "800", letterSpacing: 0 }}>
          Define Your Plan Size
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 17, lineHeight: 25 }}>
          Recipe count matters here because you may want to cook once and eat the same lunch multiple times.
        </Text>
      </View>

      <SectionCard>
        <Stepper
          label="Eater Count"
          value={preset.eaterCount}
          onDecrement={() => setEaterCount(preset.eaterCount - 1)}
          onIncrement={() => setEaterCount(preset.eaterCount + 1)}
        />
        <Stepper
          label="Target Recipe Count"
          value={preset.targetRecipeCount}
          onDecrement={() => setTargetRecipeCount(preset.targetRecipeCount - 1)}
          onIncrement={() => setTargetRecipeCount(preset.targetRecipeCount + 1)}
        />
      </SectionCard>

      <SectionCard>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Horizon" value={`${preset.horizonDays} Days`} />
          <Metric label="Appetite" value={preset.appetiteProfile} />
        </View>
      </SectionCard>

      <PrimaryButton label="Next: Kitchen Baseline" onPress={() => router.push("/onboarding/baseline")} />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
