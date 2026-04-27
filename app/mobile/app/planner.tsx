import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Metric, Pill, PrimaryButton, RecipeCard, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function PlannerRoute() {
  const {
    addRecipe,
    clearError,
    completePlan,
    draft,
    error,
    isBusy,
    planDetails,
    preset,
    recommendations,
    removeRecipe,
    selectedRecipeIds,
    selectedRecipes
  } = useAppState();
  const draftReady = selectedRecipeIds.length >= 2;
  const efficiency = Math.min(92, 52 + selectedRecipeIds.length * 6);
  const projectedMeals =
    selectedRecipes.reduce((total, recipe) => total + Math.max(1, recipe.estimatedMealUses), 0) +
    Math.max(0, (draft?.targetRecipeCount ?? preset.targetRecipeCount) - selectedRecipes.length) * 2;

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Planner" }} />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 36, fontWeight: "800", letterSpacing: -1.2 }}>
          Pantry Inventory Impact
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          ZeroShelf is now shaping the rest of the recipe set around what you have already picked.
        </Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Draft Efficiency" value={`${efficiency}%`} accent />
          <Metric label="Selected" value={`${selectedRecipeIds.length}/${draft?.targetRecipeCount ?? preset.targetRecipeCount}`} />
          <Metric label="Projected Meals" value={`${projectedMeals}`} />
        </View>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 22 }}>
          Recipe count is the thing you control here. Each recipe can still cover multiple lunches or dinners.
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 30, fontWeight: "700" }}>
          Selected Recipe Draft
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Keep the recipes you like. ZeroShelf will work around them instead of making you restart.
        </Text>
        {selectedRecipes.map((recipe) => (
          <View
            key={recipe.id}
            style={{
              alignItems: "center",
              backgroundColor: theme.colors.surfaceMuted,
              borderRadius: theme.radius.md,
              flexDirection: "row",
              gap: theme.spacing.md,
              justifyContent: "space-between",
              padding: theme.spacing.md
            }}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "700" }}>
                {recipe.title}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {recipe.goalTags.slice(0, 2).map((tag) => (
                  <Pill key={`${recipe.id}-${tag}`} label={tag.replace(/-/g, " ")} />
                ))}
                {recipe.sourceCategory ? <Pill label={recipe.sourceCategory} /> : null}
              </View>
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14 }}>
                {recipe.estimatedMealUses} meals from one cook | {recipe.newItemsCount} new items
              </Text>
            </View>
            <Pressable
              onPress={() => removeRecipe(recipe.id)}
              style={({ pressed }) => ({
                backgroundColor: pressed ? theme.colors.warning : theme.colors.warningSoft,
                borderRadius: theme.radius.sm,
                paddingHorizontal: 12,
                paddingVertical: 10
              })}
            >
              <Text selectable style={{ color: theme.colors.warning, fontSize: 12, fontWeight: "700", letterSpacing: 0.8 }}>
                REMOVE
              </Text>
            </Pressable>
          </View>
        ))}
      </SectionCard>

      <View style={{ gap: theme.spacing.sm }}>
        <Text selectable style={{ color: theme.colors.text, fontSize: 30, fontWeight: "700" }}>
          Suggested Additions
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          These recipes fit the current draft and keep the set from drifting into waste-heavy territory.
        </Text>
      </View>

      {recommendations.map((recipe) => (
        <RecipeCard
          key={recipe.id}
          recipe={recipe}
          actionLabel={isBusy ? "WORKING..." : "ADD TO PLAN"}
          onAction={() => {
            void addRecipe(recipe.id);
          }}
          disabled={isBusy}
        />
      ))}

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700", textAlign: "center" }}>
          Finish My Plan
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22, textAlign: "center" }}>
          ZeroShelf will keep your picks locked, add the remaining recipes, and show any acceptable small leftovers before you start.
        </Text>
        <PrimaryButton
          label={!draftReady ? "SELECT AT LEAST 2 RECIPES" : isBusy ? "COMPLETING..." : "FINISH MY PLAN"}
          onPress={() => {
            if (!draftReady) {
              return;
            }

            clearError();
            void (async () => {
              const result = await completePlan();
              if (result === "completed") {
                router.push("/plan");
                return;
              }

              if (result === "premium_required") {
                router.push("/paywall");
              }
            })();
          }}
          disabled={isBusy}
        />
        <SecondaryButton
          label="Go To Grocery"
          onPress={() => router.push("/grocery")}
          disabled={!planDetails}
        />
      </SectionCard>

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
