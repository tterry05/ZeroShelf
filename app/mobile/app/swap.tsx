import { router, Stack } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { PrimaryButton, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function SwapRoute() {
  const { planDetails } = useAppState();
  const suggestion = planDetails?.swapSuggestions[0] ?? null;

  if (!suggestion) {
    return (
      <ScrollView
        contentContainerStyle={{
          backgroundColor: theme.colors.background,
          gap: theme.spacing.lg,
          padding: theme.spacing.lg
        }}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Stack.Screen options={{ title: "Conflict Repair" }} />
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          No repair suggestions are needed for the current plan.
        </Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Conflict Repair" }} />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, fontWeight: "700", letterSpacing: 1 }}>
          INGREDIENT CONFLICT FOUND
        </Text>
        <Text selectable style={{ color: theme.colors.text, fontSize: 34, fontWeight: "800", letterSpacing: -1.2 }}>
          Your current picks leave too much {suggestion.ingredient.toLowerCase()} behind.
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          ZeroShelf can suggest a smaller repair instead of forcing you to start over.
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
          CURRENT
        </Text>
        <Image
          source="https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=1200&q=80"
          style={{ borderRadius: theme.radius.md, height: 180, width: "100%" }}
        />
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "700" }}>
          {suggestion.outgoingRecipeTitle}
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.primary, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
          SUGGESTION
        </Text>
        <Image
          source="https://images.unsplash.com/photo-1625944524162-8c1e1b48731a?auto=format&fit=crop&w=1200&q=80"
          style={{ borderRadius: theme.radius.md, height: 180, width: "100%" }}
        />
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "700" }}>
          {suggestion.incomingRecipeTitle}
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          {suggestion.note}
        </Text>
      </SectionCard>

      <PrimaryButton label="Back To Plan" onPress={() => router.back()} />
      <SecondaryButton label="View Grocery Instead" onPress={() => router.push("/grocery")} />
    </ScrollView>
  );
}
