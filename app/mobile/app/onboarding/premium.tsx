import { router, Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { OnboardingProgress, PrimaryButton, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function PremiumIngredientsRoute() {
  const { error, inventoryInput, premium, saveInventory, setInventoryInput } = useAppState();

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Current Ingredients" }} />
      <OnboardingProgress currentStep={4} label="Ingredients" totalSteps={5} />

      <View style={{ gap: 8 }}>
        <Text selectable style={{ color: theme.colors.text, fontSize: 34, fontWeight: "800", letterSpacing: 0 }}>
          Current Ingredients
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 17, lineHeight: 25 }}>
          Premium users can paste loose pantry text and ZeroShelf will prioritize recipes that finish it off first.
        </Text>
      </View>

      <SectionCard>
        <View
          style={{
            backgroundColor: theme.colors.surfaceMuted,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.md,
            borderWidth: 1,
            minHeight: 220,
            padding: theme.spacing.md
          }}
        >
          {premium ? (
            <TextInput
              multiline
              onChangeText={setInventoryInput}
              placeholder="2 lbs chicken breast, half bag spinach, open jar of pesto, 1 bunch cilantro..."
              placeholderTextColor={theme.colors.textMuted}
              style={{
                color: theme.colors.text,
                fontFamily: "monospace",
                fontSize: 15,
                lineHeight: 24,
                minHeight: 190,
                textAlignVertical: "top"
              }}
              value={inventoryInput}
            />
          ) : (
            <Text selectable style={{ color: theme.colors.textMuted, fontFamily: "monospace", fontSize: 15, lineHeight: 28 }}>
              2 lbs chicken breast, half bag spinach, open jar of pesto, 1 bunch cilantro...
            </Text>
          )}
        </View>
        <View
          style={{
            backgroundColor: theme.colors.warningSoft,
            borderRadius: theme.radius.md,
            padding: theme.spacing.md
          }}
        >
          <Text selectable style={{ color: theme.colors.warning, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
            {premium ? "PREMIUM ACTIVE" : "PREMIUM ONLY"}
          </Text>
          <Text selectable style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24, marginTop: 8 }}>
            {premium
              ? "Your ingredient snapshot will be parsed and fed into the recipe completion step."
              : "Pantry-aware planning becomes available after the free first completed plan."}
          </Text>
        </View>
      </SectionCard>

      {premium ? (
        <PrimaryButton
          label="Save Current Ingredients"
          onPress={() => {
            void saveInventory();
          }}
        />
      ) : (
        <PrimaryButton label="See Premium Upgrade" onPress={() => router.push("/paywall")} />
      )}
      <SecondaryButton label="Skip For Now" onPress={() => router.push("/onboarding/finalize")} />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
