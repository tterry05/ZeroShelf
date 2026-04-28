import * as Linking from "expo-linking";
import { Stack, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { Pill, PrimaryButton, SectionCard, SecondaryButton } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

function getReasonPalette(kind: string) {
  if (kind === "ingredient_similarity" || kind === "package_fit" || kind === "premium_inventory_use") {
    return {
      backgroundColor: theme.colors.primarySoft,
      labelColor: theme.colors.primary
    };
  }

  return {
    backgroundColor: theme.colors.warningSoft,
    labelColor: theme.colors.warning
  };
}

export default function RecipeDetailRoute() {
  const params = useLocalSearchParams<{ id: string }>();
  const { addRecipe, error, getRecipeById, isBusy, reportRecipeSource, reportedRecipeIds, selectedRecipeIds } = useAppState();
  const [recipe, setRecipe] = React.useState<Awaited<ReturnType<typeof getRecipeById>>>(null);

  React.useEffect(() => {
    let active = true;
    if (!params.id) {
      return;
    }

    void (async () => {
      const nextRecipe = await getRecipeById(params.id);
      if (active) {
        setRecipe(nextRecipe);
      }
    })();

    return () => {
      active = false;
    };
  }, [getRecipeById, params.id]);

  if (!recipe) {
    return (
      <ScrollView
        contentContainerStyle={{
          backgroundColor: theme.colors.background,
          gap: theme.spacing.lg,
          padding: theme.spacing.lg
        }}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Stack.Screen options={{ title: "Recipe Manifest" }} />
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          Loading recipe details...
        </Text>
      </ScrollView>
    );
  }

  const alreadySelected = selectedRecipeIds.includes(recipe.id);
  const alreadyReported = reportedRecipeIds.includes(recipe.id);

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        paddingBottom: theme.spacing.xl
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Recipe Manifest" }} />

      <Image source={recipe.imageUrl} style={{ height: 280, width: "100%" }} />

      <View style={{ gap: theme.spacing.md, paddingHorizontal: theme.spacing.lg }}>
        <View style={{ gap: 8 }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 40, fontWeight: "800", letterSpacing: -1.4 }}>
            {recipe.title}
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16 }}>
            {recipe.prepTimeMinutes} min | {recipe.servings} servings | {recipe.sourceName}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {recipe.goalTags.map((tag) => (
              <Pill key={`${recipe.id}-${tag}`} label={tag.replace(/-/g, " ")} />
            ))}
            {recipe.sourceCategory ? <Pill label={recipe.sourceCategory} /> : null}
            {recipe.sourceArea ? <Pill label={recipe.sourceArea} /> : null}
            {recipe.dishTypes.slice(0, 2).map((dishType) => (
              <Pill key={`${recipe.id}-${dishType}`} label={dishType.replace(/-/g, " ")} />
            ))}
          </View>
        </View>

        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
            Why This Fits Your Plan
          </Text>
          {recipe.reasons.map((reason) => {
            const palette = getReasonPalette(reason.kind);
            return (
              <View
                key={reason.title}
                style={{
                  backgroundColor: palette.backgroundColor,
                  borderRadius: theme.radius.md,
                  gap: 6,
                  padding: theme.spacing.md
                }}
              >
              <Text
                selectable
                style={{
                  color: palette.labelColor,
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1
                }}
              >
                {reason.title.toUpperCase()}
              </Text>
              <Text selectable style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}>
                {reason.body}
              </Text>
              </View>
            );
          })}
        </SectionCard>

        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
            Ingredients
          </Text>
          {recipe.ingredients.map((ingredient) => (
            <View
              key={`${recipe.id}-${ingredient.name}`}
              style={{
                alignItems: "center",
                borderBottomColor: theme.colors.border,
                borderBottomWidth: 1,
                flexDirection: "row",
                justifyContent: "space-between",
                paddingVertical: 12
              }}
            >
              <View style={{ flex: 1, gap: 4, paddingRight: 12 }}>
                <Text selectable style={{ color: theme.colors.text, fontSize: 16, fontWeight: "600" }}>
                  {ingredient.name}
                </Text>
                <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14 }}>
                  {ingredient.quantity}
                </Text>
              </View>
              <Text
                selectable
                style={{
                  color:
                    ingredient.pantryStatus === "required"
                      ? theme.colors.textMuted
                      : ingredient.pantryStatus === "baseline"
                        ? theme.colors.warning
                        : theme.colors.primary,
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1
                }}
              >
                {ingredient.pantryStatus === "required"
                  ? "REQ"
                  : ingredient.pantryStatus === "baseline"
                    ? "BASELINE"
                    : "IN DRAFT"}
              </Text>
            </View>
          ))}
        </SectionCard>

        {alreadySelected ? (
          <SecondaryButton label="Already In Plan" onPress={() => {}} disabled />
        ) : (
          <PrimaryButton label={isBusy ? "Adding..." : "Add To Plan"} onPress={() => void addRecipe(recipe.id)} disabled={isBusy} />
        )}
        <PrimaryButton
          label="Open Full Recipe On Source Site"
          onPress={() => {
            void Linking.openURL(recipe.sourceUrl);
          }}
        />
        <SecondaryButton
          label={alreadyReported ? "Source Issue Reported" : "Report Broken Source"}
          onPress={() => {
            if (!alreadyReported) {
              void reportRecipeSource(recipe.id);
            }
          }}
          disabled={alreadyReported || isBusy}
        />
        {error ? (
          <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
            {error}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}
