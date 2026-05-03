import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { OnboardingProgress, PrimaryButton, Pill, SectionCard } from "@/components/ui";
import { recipeGoalOptions } from "@/lib/defaults";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function PreferencesRoute() {
  const { error, onboardingOptions, preset, setMaxPrepMinutes, toggleCuisine, toggleDietaryTag, toggleGoalTag } = useAppState();
  const visibleGoalOptions = onboardingOptions.goalTags.map((tag) => {
    const catalogOption = recipeGoalOptions.find((option) => option.id === tag);
    return catalogOption ?? { description: "Available in the current recipe catalog.", id: tag as any, label: tag };
  });

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Taste & Effort" }} />
      <OnboardingProgress
        currentStep={1}
        label="Taste"
        totalSteps={5}
        title="Taste & effort"
        body="Pick the flavors, dietary rules, and effort level that should shape the plan before any recipes show up."
      />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Cuisines
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {onboardingOptions.cuisines.map((tag) => (
            <Pressable key={tag} onPress={() => toggleCuisine(tag)}>
              <Pill label={tag} active={preset.cuisines.includes(tag)} />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Dietary Boundaries
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {onboardingOptions.dietaryTags.map((tag) => (
            <Pressable key={tag} onPress={() => toggleDietaryTag(tag)}>
              <Pill label={tag} active={preset.dietaryTags.includes(tag)} />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Recipe Goals
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          These tags steer recommendations toward the kinds of recipes people actually search for, like meal prep or protein-heavy picks.
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {visibleGoalOptions.map((tag) => (
            <Pressable key={tag.id} onPress={() => toggleGoalTag(tag.id)}>
              <Pill label={tag.label} active={preset.goalTags.includes(tag.id)} />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Planning Bias
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Faster recipes stay favored until you deliberately open the range. Current max prep time: {preset.maxPrepMinutes} minutes.
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {[20, 30, 45, 60, 90].map((minutes) => (
            <Pressable key={minutes} onPress={() => setMaxPrepMinutes(minutes)}>
              <Pill label={`${minutes} min`} active={preset.maxPrepMinutes === minutes} />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <PrimaryButton label="Next: Household Setup" onPress={() => router.push("/onboarding/household")} />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
