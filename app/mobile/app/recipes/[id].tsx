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

function formatCompactCount(value: number | null) {
  if (value == null || value <= 0) {
    return null;
  }

  if (value >= 1000) {
    return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  }

  return `${Math.round(value)}`;
}

function getHostedCopy(status: "external_only" | "hosted_snapshot" | "needs_review") {
  if (status === "hosted_snapshot") {
    return {
      label: "HOSTED SNAPSHOT",
      body: "You can read the ingredient list and cooking steps here in ZeroShelf. Keep the original source linked as backup."
    };
  }

  if (status === "needs_review") {
    return {
      label: "PARTIAL SNAPSHOT",
      body: "ZeroShelf captured some recipe structure, but you should still verify the original page before cooking."
    };
  }

  return {
    label: "SOURCE FALLBACK",
    body: "This recipe still relies on the publisher page for full cooking steps."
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
  const hostedCopy = getHostedCopy(recipe.content.status);
  const qualityLine = recipe.quality.score != null ? `Quality ${Math.round(recipe.quality.score)}/100` : null;
  const sourceRatingLine =
    recipe.quality.ratingValue != null
      ? `${recipe.quality.ratingValue.toFixed(1)}/${recipe.quality.ratingScale ?? 5}${recipe.quality.ratingCount ? ` from ${formatCompactCount(recipe.quality.ratingCount)} ratings` : ""}`
      : null;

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
            {recipe.prepTimeMinutes} min | {recipe.servings} servings | {recipe.publisherName ?? recipe.sourceName}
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
          <Text selectable style={{ color: theme.colors.text, fontSize: 26, fontWeight: "700" }}>
            Recipe Quality
          </Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
            {qualityLine ? <Pill label={qualityLine} active /> : null}
            {sourceRatingLine ? <Pill label={sourceRatingLine} /> : null}
            <Pill label={hostedCopy.label.toLowerCase()} />
          </View>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            {hostedCopy.body}
          </Text>
          {recipe.content.heroDescription ? (
            <Text selectable style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}>
              {recipe.content.heroDescription}
            </Text>
          ) : null}
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
            Publisher: {recipe.publisherName ?? recipe.sourceName}
            {recipe.content.authorName ? ` · Author: ${recipe.content.authorName}` : ""}
          </Text>
          {recipe.content.attributionText ? (
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
              {recipe.content.attributionText}
            </Text>
          ) : null}
        </SectionCard>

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

        {recipe.content.instructions.length > 0 ? (
          <SectionCard>
            <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
              Cook In ZeroShelf
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              Hosted instructions make the recipe usable without forcing a jump out to the web.
            </Text>
            {recipe.content.yieldText || recipe.content.timeText ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {recipe.content.yieldText ? <Pill label={recipe.content.yieldText} /> : null}
                {recipe.content.timeText ? <Pill label={recipe.content.timeText} /> : null}
              </View>
            ) : null}
            {recipe.content.instructions.map((step) => (
              <View
                key={`${recipe.id}-step-${step.stepNumber}`}
                style={{
                  borderBottomColor: theme.colors.border,
                  borderBottomWidth: 1,
                  gap: 6,
                  paddingBottom: 12
                }}
              >
                <Text selectable style={{ color: theme.colors.primary, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
                  STEP {step.stepNumber}
                </Text>
                <Text selectable style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}>
                  {step.text}
                </Text>
                {(step.durationText || step.temperatureText || step.detail) ? (
                  <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
                    {[step.durationText, step.temperatureText, step.detail].filter(Boolean).join(" · ")}
                  </Text>
                ) : null}
              </View>
            ))}
            {recipe.content.equipment.length > 0 ? (
              <View style={{ gap: 8 }}>
                <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "700" }}>
                  Equipment
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {recipe.content.equipment.map((item) => (
                    <Pill key={`${recipe.id}-equipment-${item}`} label={item} />
                  ))}
                </View>
              </View>
            ) : null}
            {recipe.content.storageNotes ? (
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 22 }}>
                {recipe.content.storageNotes}
              </Text>
            ) : null}
          </SectionCard>
        ) : null}

        {alreadySelected ? (
          <SecondaryButton label="Already In Plan" onPress={() => {}} disabled />
        ) : (
          <PrimaryButton label={isBusy ? "Adding..." : "Add To Plan"} onPress={() => void addRecipe(recipe.id)} disabled={isBusy} />
        )}
        <PrimaryButton
          label={recipe.content.instructions.length > 0 ? "Open Original Recipe For Backup" : "Open Full Recipe On Source Site"}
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
