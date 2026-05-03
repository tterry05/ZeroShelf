import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { OnboardingProgress, PrimaryButton, ScreenHeader, SectionCard } from "@/components/ui";
import { baselineOptions } from "@/lib/defaults";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

function ToggleTile({
  emoji,
  label,
  active,
  onPress
}: {
  emoji: string;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        backgroundColor: active ? theme.colors.primarySoft : theme.colors.surface,
        borderColor: active ? theme.colors.primary : theme.colors.border,
        borderRadius: theme.radius.md,
        borderWidth: 1,
        minHeight: 92,
        padding: theme.spacing.md,
        width: "48%"
      }}
    >
      <Text selectable style={{ fontSize: 28 }}>
        {emoji}
      </Text>
      <Text selectable style={{ color: theme.colors.text, fontSize: 16, fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function BaselineRoute() {
  const { error, preset, toggleBaselineItem } = useAppState();

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Kitchen Baseline" }} />
      <OnboardingProgress currentStep={3} label="Kitchen" totalSteps={5} />

      <ScreenHeader
        title="Common Household Ingredients"
        body="Mark the staples you normally keep around. ZeroShelf treats these as owned items so grocery lists stay realistic."
      />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Usually In Your Kitchen
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md, justifyContent: "space-between" }}>
          {baselineOptions.map((item) => (
            <ToggleTile
              key={item.label}
              emoji={item.emoji}
              label={item.label}
              active={preset.baselineItems.includes(item.label)}
              onPress={() => toggleBaselineItem(item.label)}
            />
          ))}
        </View>
      </SectionCard>

      <PrimaryButton label="Next: Current Ingredients" onPress={() => router.push("/onboarding/premium")} />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
