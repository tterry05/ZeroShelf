import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { PrimaryButton, Pill, SectionCard } from "@/components/ui";
import { cuisineOptions, dietaryOptions, recipeGoalOptions } from "@/lib/defaults";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function PreferencesRoute() {
  const { error, preset, toggleCuisine, toggleDietaryTag, toggleGoalTag } = useAppState();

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

      <View style={{ gap: 8 }}>
        <Text selectable style={{ color: theme.colors.text, fontSize: 40, fontWeight: "800", letterSpacing: -1.2 }}>
          Taste & Effort
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 17, lineHeight: 25 }}>
          Define the kinds of recipes ZeroShelf should keep near your draft.
        </Text>
      </View>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
          Cuisines
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {cuisineOptions.map((tag) => (
            <Pressable key={tag} onPress={() => toggleCuisine(tag)}>
              <Pill label={tag} active={preset.cuisines.includes(tag)} />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
          Dietary Boundaries
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {dietaryOptions.map((tag) => (
            <Pressable key={tag} onPress={() => toggleDietaryTag(tag)}>
              <Pill label={tag} active={preset.dietaryTags.includes(tag)} />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
          Recipe Goals
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          These tags steer recommendations toward the kinds of recipes people actually search for, like meal prep or protein-heavy picks.
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          {recipeGoalOptions.map((tag) => (
            <Pressable key={tag.id} onPress={() => toggleGoalTag(tag.id)}>
              <Pill label={tag.label} active={preset.goalTags.includes(tag.id)} />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
          Planning Bias
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Faster recipes stay favored until you deliberately open the range. Current max prep time: {preset.maxPrepMinutes} minutes.
        </Text>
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
