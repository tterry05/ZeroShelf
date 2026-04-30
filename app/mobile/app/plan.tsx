import { router, Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { Metric, PrimaryButton, ScreenHeader, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function PlanRoute() {
  const { error, isBusy, planDetails, planSelectedRecipes, planSystemRecipes, startPlan } = useAppState();

  if (!planDetails) {
    return (
      <ScrollView
        contentContainerStyle={{
          backgroundColor: theme.colors.background,
          gap: theme.spacing.lg,
          padding: theme.spacing.lg
        }}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Stack.Screen options={{ title: "Plan Details" }} />
        <ScreenHeader title="No finalized plan yet." body="Finish a draft from Planner and the recipe mix, grocery estimate, leftovers, and schedule will appear here." />
      </ScrollView>
    );
  }

  const selectedTitles = planSelectedRecipes.map((recipe) => recipe.title);
  const systemTitles = planSystemRecipes.map((recipe) => recipe.title);

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Plan Details" }} />

      <ScreenHeader eyebrow="Plan Ready" title={planDetails.title} body="Review the exact recipe mix and leftover disclosure before starting." />

      <SectionCard>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Meals" value={`${planDetails.estimatedMealsCovered}`} />
          <Metric label="Total Est." value={`$${planDetails.estimatedTotalCost.toFixed(2)}`} />
          <Metric label="Reuse" value={`${Math.round(planDetails.reuseScore * 100)}%`} accent />
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          The Mix
        </Text>
        <View style={{ gap: theme.spacing.md }}>
          <View style={{ backgroundColor: theme.colors.surfaceMuted, borderRadius: theme.radius.md, gap: 8, padding: theme.spacing.md }}>
            <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "700" }}>
              Selected By You
            </Text>
            {selectedTitles.map((title) => (
              <Text key={title} selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
                {title}
              </Text>
            ))}
          </View>
          <View style={{ backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.md, gap: 8, padding: theme.spacing.md }}>
            <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "700" }}>
              Added By ZeroShelf
            </Text>
            {systemTitles.map((title) => (
              <Text key={title} selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
                {title}
              </Text>
            ))}
            <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontStyle: "italic", lineHeight: 22 }}>
              Added recipes are the ones ZeroShelf used to close ingredient gaps and keep the plan practical.
            </Text>
          </View>
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Schedule View
        </Text>
        {planDetails.blocks.map((block) => (
          <View
            key={block.id}
            style={{
              borderBottomColor: theme.colors.border,
              borderBottomWidth: 1,
              gap: 6,
              paddingVertical: 12
            }}
          >
            <Text selectable style={{ color: theme.colors.primary, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
              {block.label.toUpperCase()}
            </Text>
            <Text selectable style={{ color: theme.colors.text, fontSize: 16, fontWeight: "600" }}>
              {block.recipeTitle}
            </Text>
            {block.explanation ? (
              <Text selectable style={{ color: theme.colors.textMuted, flex: 1, fontSize: 13, lineHeight: 18 }}>
                {block.explanation}
              </Text>
            ) : null}
          </View>
        ))}
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Leftover Disclosure
        </Text>
        {planDetails.leftovers.length === 0 ? (
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            No notable leftover risk was returned for this plan.
          </Text>
        ) : null}
        {planDetails.leftovers.map((leftover) => (
          <View
            key={leftover.ingredient}
            style={{
              backgroundColor: theme.colors.warningSoft,
              borderRadius: theme.radius.md,
              gap: 8,
              padding: theme.spacing.md
            }}
          >
            <Text selectable style={{ color: theme.colors.warning, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
              ACCEPTABLE SMALL REMAINDER
            </Text>
            <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "700" }}>
              {leftover.ingredient}: {leftover.amount}
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              {leftover.note}
            </Text>
          </View>
        ))}
      </SectionCard>

      <PrimaryButton
        label={isBusy ? "Starting..." : "Start This Plan"}
        onPress={() => {
          void (async () => {
            await startPlan();
            router.push("/active");
          })();
        }}
        disabled={isBusy}
      />
      <SecondaryButton
        label={planDetails.swapSuggestions.length > 0 ? "View Swap Repairs" : "No Swap Repairs Needed"}
        onPress={() => router.push("/swap")}
        disabled={planDetails.swapSuggestions.length === 0}
      />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
