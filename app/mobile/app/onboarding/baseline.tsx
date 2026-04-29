import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { OnboardingProgress, PrimaryButton, SectionCard } from "@/components/ui";
import { baselineOptions, equipmentOptions } from "@/lib/defaults";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

function ToggleTile({
  label,
  active,
  onPress
}: {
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
      <Text selectable style={{ color: theme.colors.text, fontSize: 16, fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function BaselineRoute() {
  const { error, preset, toggleBaselineItem, toggleEquipment } = useAppState();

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

      <View style={{ gap: 8 }}>
        <Text selectable style={{ color: theme.colors.text, fontSize: 34, fontWeight: "800", letterSpacing: 0 }}>
          What Is Usually In Your Kitchen?
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 17, lineHeight: 25 }}>
          These assumptions keep ZeroShelf from buying staples you generally already have.
        </Text>
      </View>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 24, fontWeight: "700" }}>
          Baseline Pantry
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md, justifyContent: "space-between" }}>
          {baselineOptions.map((item) => (
            <ToggleTile
              key={item}
              label={item}
              active={preset.baselineItems.includes(item)}
              onPress={() => toggleBaselineItem(item)}
            />
          ))}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 24, fontWeight: "700" }}>
          Equipment
        </Text>
        <View style={{ gap: theme.spacing.sm }}>
          {equipmentOptions.map((item) => (
            <Pressable
              key={item}
              onPress={() => toggleEquipment(item)}
              style={{
                backgroundColor: preset.equipment.includes(item) ? theme.colors.primarySoft : theme.colors.surface,
                borderColor: preset.equipment.includes(item) ? theme.colors.primary : theme.colors.border,
                borderRadius: theme.radius.md,
                borderWidth: 1,
                padding: theme.spacing.md
              }}
            >
              <Text selectable style={{ color: theme.colors.text, fontSize: 17, fontWeight: "600" }}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <PrimaryButton label="Next: Premium Ingredients" onPress={() => router.push("/onboarding/premium")} />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
