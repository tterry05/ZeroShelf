import { Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { Metric, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function GroceryRoute() {
  const { planDetails } = useAppState();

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
        <Stack.Screen options={{ title: "Grocery Manifest" }} />
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          Finish a plan first and the package-balanced grocery list will appear here.
        </Text>
      </ScrollView>
    );
  }

  const toBuy = planDetails.groceryItems.filter((item) => item.state === "to_buy");
  const owned = planDetails.groceryItems.filter((item) => item.state !== "to_buy");

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Grocery Manifest" }} />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 40, fontWeight: "800", letterSpacing: -1.2 }}>
          Grocery Manifest
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16 }}>
          Generated from the active recipe set, not from a loose shopping brainstorm.
        </Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Total Est." value={`$${planDetails.estimatedTotalCost.toFixed(2)}`} />
          <Metric label="Accuracy" value={`${Math.round(planDetails.marketAccuracyScore * 100)}%`} accent />
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 30, fontWeight: "700" }}>
          To Buy
        </Text>
        {toBuy.map((item) => (
          <View
            key={item.id}
            style={{
              backgroundColor: theme.colors.surfaceMuted,
              borderRadius: theme.radius.md,
              gap: 6,
              padding: theme.spacing.md
            }}
          >
            <View style={{ alignItems: "center", flexDirection: "row", justifyContent: "space-between" }}>
              <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "700" }}>
                {item.name}
              </Text>
              <Text
                selectable
                style={{
                  color: item.tempZone === "cold" ? theme.colors.primary : theme.colors.textMuted,
                  fontSize: 12,
                  fontWeight: "700",
                  letterSpacing: 1
                }}
              >
                {item.tempZone === "cold" ? "COLD" : item.aisle.toUpperCase()}
              </Text>
            </View>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14 }}>
              {item.aisle}
            </Text>
            <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "600" }}>
              QTY: {item.quantity}
            </Text>
          </View>
        ))}
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 30, fontWeight: "700" }}>
          Already Owned
        </Text>
        {owned.map((item) => (
          <View
            key={item.id}
            style={{
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              gap: 6,
              padding: theme.spacing.md
            }}
          >
            <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "700" }}>
              {item.name}
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14 }}>
              {item.quantity}
            </Text>
            {item.note ? (
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
                {item.note}
              </Text>
            ) : null}
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}
