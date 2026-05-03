import type { Recipe } from "@zeroshelf/shared";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Link } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";

import { theme } from "@/lib/theme";

function fireTap() {
  if (process.env.EXPO_OS === "ios") {
    void Haptics.selectionAsync();
  }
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

function getRecipeQualityLabel(recipe: Recipe) {
  if (recipe.quality.score != null) {
    return `quality ${Math.round(recipe.quality.score)}`;
  }

  if (recipe.quality.ratingValue != null) {
    const scale = recipe.quality.ratingScale ?? 5;
    return `${recipe.quality.ratingValue.toFixed(1)}/${scale}`;
  }

  return null;
}

function getRecipeSourceStateLabel(recipe: Recipe) {
  if (recipe.content.status === "hosted_snapshot") {
    return "hosted recipe";
  }

  if (recipe.content.status === "needs_review") {
    return "review content";
  }

  return "source link";
}

export function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.md,
        borderWidth: 1,
        gap: theme.spacing.md,
        padding: theme.spacing.md,
        boxShadow: "0 1px 3px rgba(17, 24, 20, 0.06)"
      }}
    >
      {children}
    </View>
  );
}

export function ScreenHeader({
  body,
  eyebrow,
  title
}: {
  body?: string;
  eyebrow?: string;
  title: string;
}) {
  return (
    <View style={{ gap: 8 }}>
      {eyebrow ? (
        <Text selectable style={{ color: theme.colors.primary, fontSize: 12, fontWeight: "800", letterSpacing: 1 }}>
          {eyebrow.toUpperCase()}
        </Text>
      ) : null}
      <Text selectable style={{ color: theme.colors.text, fontSize: 32, fontWeight: "800", letterSpacing: 0, lineHeight: 38 }}>
        {title}
      </Text>
      {body ? (
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}

export function OnboardingProgress({
  currentStep,
  body,
  label,
  title,
  totalSteps
}: {
  body?: string;
  currentStep: number;
  label: string;
  title?: string;
  totalSteps: number;
}) {
  const progress = Math.min(Math.max(currentStep / totalSteps, 0), 1);

  return (
    <View style={{ gap: theme.spacing.md }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
          SETUP
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
          {currentStep}/{totalSteps} {label.toUpperCase()}
        </Text>
      </View>
      <View
        style={{
          backgroundColor: theme.colors.border,
          borderRadius: 999,
          height: 8,
          overflow: "hidden"
        }}
      >
      <View
        style={{
          backgroundColor: theme.colors.primary,
          borderRadius: 999,
          height: "100%",
          width: `${progress * 100}%`
        }}
      />
      </View>
      {title ? (
        <View style={{ gap: 8 }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 30, fontWeight: "800", lineHeight: 36 }}>
            {title}
          </Text>
          {body ? (
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              {body}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        if (disabled) {
          return;
        }
        fireTap();
        onPress();
      }}
      style={({ pressed }) => ({
        alignItems: "center",
        backgroundColor: disabled
          ? theme.colors.border
          : pressed
            ? theme.colors.primaryPressed
            : theme.colors.primary,
        borderRadius: theme.radius.md,
        opacity: disabled ? 0.65 : 1,
        minHeight: 52,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 14
      })}
    >
      <Text
        selectable
        style={{
          color: "white",
          fontSize: 16,
          fontWeight: "700",
          letterSpacing: 0
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled = false
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        if (disabled) {
          return;
        }
        fireTap();
        onPress();
      }}
      style={({ pressed }) => ({
        alignItems: "center",
        backgroundColor: disabled
          ? theme.colors.surfaceMuted
          : pressed
            ? theme.colors.surfaceMuted
            : theme.colors.surface,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.md,
        borderWidth: 1,
        opacity: disabled ? 0.65 : 1,
        minHeight: 52,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 14
      })}
    >
      <Text
        selectable
        style={{
          color: theme.colors.text,
          fontSize: 16,
          fontWeight: "600",
          letterSpacing: 0
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Pill({
  label,
  active = false
}: {
  label: string;
  active?: boolean;
}) {
  return (
    <View
      style={{
        backgroundColor: active ? theme.colors.primary : theme.colors.surface,
        borderColor: active ? theme.colors.primary : theme.colors.border,
        borderRadius: 999,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 8
      }}
    >
      <Text
        selectable
        style={{
          color: active ? "white" : theme.colors.text,
          fontSize: 13,
          fontWeight: "600"
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function Metric({
  label,
  value,
  accent = false
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text selectable style={{ color: theme.colors.textMuted, fontSize: 11, fontWeight: "700", letterSpacing: 1 }}>
        {label.toUpperCase()}
      </Text>
      <Text
        selectable
        style={{
          color: accent ? theme.colors.primary : theme.colors.text,
          fontSize: 18,
          fontVariant: ["tabular-nums"],
          fontWeight: "700"
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export function RecipeCard({
  recipe,
  actionLabel,
  onAction,
  disabled = false
}: {
  recipe: Recipe;
  actionLabel: string;
  onAction: () => void;
  disabled?: boolean;
}) {
  return (
    <SectionCard>
      <Link href={{ pathname: "/recipes/[id]", params: { id: recipe.id } }} asChild>
        <Link.Trigger>
          <Pressable style={{ gap: theme.spacing.md }}>
            <Image
              source={recipe.imageUrl}
              style={{
                borderRadius: theme.radius.md,
                height: 170,
                width: "100%"
              }}
            />
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <View
                  style={{
                    alignSelf: "flex-start",
                    backgroundColor: recipe.newItemsCount <= 3 ? theme.colors.primarySoft : theme.colors.warningSoft,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4
                  }}
                >
                  <Text
                    selectable
                    style={{
                      color: recipe.newItemsCount <= 3 ? theme.colors.primary : theme.colors.warning,
                      fontSize: 11,
                      fontWeight: "700",
                      letterSpacing: 0.8
                    }}
                  >
                    {recipe.newItemsCount <= 3 ? "HIGH EFFICIENCY MATCH" : "MODERATE MATCH"}
                  </Text>
                </View>
                <View
                  style={{
                    alignSelf: "flex-start",
                    backgroundColor: theme.colors.surfaceMuted,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4
                  }}
                >
                  <Text selectable style={{ color: theme.colors.textMuted, fontSize: 11, fontWeight: "700", letterSpacing: 0.8 }}>
                    {getRecipeSourceStateLabel(recipe).toUpperCase()}
                  </Text>
                </View>
                {getRecipeQualityLabel(recipe) ? (
                  <View
                    style={{
                      alignSelf: "flex-start",
                      backgroundColor: theme.colors.warningSoft,
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 4
                    }}
                  >
                    <Text selectable style={{ color: theme.colors.warning, fontSize: 11, fontWeight: "700", letterSpacing: 0.8 }}>
                      {getRecipeQualityLabel(recipe)?.toUpperCase()}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text selectable style={{ color: theme.colors.text, fontSize: 24, fontWeight: "700" }}>
                {recipe.title}
              </Text>
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14 }}>
                from {recipe.publisherName ?? recipe.sourceName}
                {recipe.quality.ratingCount ? ` | ${formatCompactCount(recipe.quality.ratingCount)} ratings` : ""}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {recipe.goalTags.slice(0, 2).map((tag) => (
                  <Pill key={`${recipe.id}-${tag}`} label={tag.replace(/-/g, " ")} />
                ))}
                {recipe.sourceCategory ? <Pill label={recipe.sourceCategory} /> : null}
              </View>
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
                {recipe.fitSummary}
              </Text>
            </View>
          </Pressable>
        </Link.Trigger>
      </Link>

      <View style={{ flexDirection: "row", gap: theme.spacing.md, justifyContent: "space-between" }}>
        <Text selectable style={{ color: recipe.newItemsCount > 3 ? theme.colors.danger : theme.colors.textMuted, fontSize: 12, fontWeight: "700" }}>
          +{recipe.newItemsCount} NEW ITEMS
        </Text>
        <Pressable
          onPress={() => {
            if (disabled) {
              return;
            }
            fireTap();
            onAction();
          }}
          style={({ pressed }) => ({
            backgroundColor: disabled
              ? theme.colors.border
              : pressed
                ? theme.colors.primaryPressed
                : theme.colors.primary,
            borderRadius: theme.radius.sm,
            opacity: disabled ? 0.65 : 1,
            paddingHorizontal: 14,
            paddingVertical: 10
          })}
        >
          <Text selectable style={{ color: "white", fontSize: 13, fontWeight: "700", letterSpacing: 0.8 }}>
            {actionLabel}
          </Text>
        </Pressable>
      </View>
    </SectionCard>
  );
}
