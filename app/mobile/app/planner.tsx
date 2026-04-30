import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Metric, Pill, PrimaryButton, RecipeCard, ScreenHeader, SecondaryButton, SectionCard } from "@/components/ui";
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

      <ScreenHeader
        eyebrow="Planner"
        title="Build the smallest useful grocery plan."
        body="Pick meals you actually want. ZeroShelf ranks hosted recipe snapshots by overlap, quality, source, and owned ingredients."
      />

      <SectionCard>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Fit Score" value={`${efficiency}%`} accent />
          <Metric label="Selected" value={`${selectedRecipeIds.length}/${draft?.targetRecipeCount ?? preset.targetRecipeCount}`} />
          <Metric label="Projected Meals" value={`${projectedMeals}`} />
        </View>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 22 }}>
          Current catalog data includes hosted instructions, quality scores, cuisines, dish types, and source categories. The draft uses that shape instead of generic meal ideas.
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Selected Recipe Draft
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Keep the recipes you like. ZeroShelf will work around them instead of making you restart.
        </Text>
        {selectedRecipes.length === 0 ? (
          <View style={{ backgroundColor: theme.colors.surfaceMuted, borderRadius: theme.radius.md, padding: theme.spacing.md }}>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              Add two recipes to unlock plan completion. Recommendations below are pulled from the live catalog shape.
            </Text>
          </View>
        ) : null}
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
                {recipe.estimatedMealUses} meals from one cook | {recipe.newItemsCount} new items | {recipe.sourceName}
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
        <Text selectable style={{ color: theme.colors.text, fontSize: 24, fontWeight: "800" }}>
          Suggested Additions
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Hosted snapshots and external sources are mixed together here. Review recipe details before cooking.
        </Text>
      </View>

      {recommendations.length === 0 ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "800" }}>
            No recommendations loaded
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            Save setup and inventory first, then refresh. If this persists, try signing out and starting a fresh session.
          </Text>
        </SectionCard>
      ) : (
        recommendations.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            actionLabel={isBusy ? "WORKING..." : "ADD TO PLAN"}
            onAction={() => {
              void addRecipe(recipe.id);
            }}
            disabled={isBusy}
          />
        ))
      )}

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800", textAlign: "center" }}>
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
