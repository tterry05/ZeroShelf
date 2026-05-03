import { router, Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { Metric, PrimaryButton, ScreenHeader, SectionCard, SecondaryButton } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState, useUserLabel } from "@/state/app-state";

export default function AccountRoute() {
  const { archivedPlans, error, freePlanUsed, isBusy, premium, revenueCatConfigured, preset, signOut, sourceReportCount } =
    useAppState();
  const userLabel = useUserLabel();

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Account" }} />

      <ScreenHeader eyebrow="Account" title={userLabel} body="Manage subscription status, saved planning defaults, source reports, and the current session." />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16 }}>
          {premium
            ? "Premium unlocked for pantry-aware planning."
            : revenueCatConfigured
              ? "RevenueCat is configured for native billing, but the purchase flow still needs SDK wiring."
              : "Local session with one free completed plan."}
        </Text>
        <PrimaryButton
          label={premium ? "Premium Active" : "Upgrade To Premium"}
          onPress={() => {
            if (premium) {
              return;
            }

            router.push("/paywall");
          }}
          disabled={premium}
        />
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Saved Preset
        </Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Days" value={`${preset.horizonDays}`} />
          <Metric label="Recipes" value={`${preset.targetRecipeCount}`} accent />
          <Metric label="Eaters" value={`${preset.eaterCount}`} />
        </View>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          {preset.name}
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Plan Access
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          {freePlanUsed && !premium
            ? "Your free completed plan has been used. The next completion will route through premium."
            : "Your first completed plan is still available."}
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Archived Plans
        </Text>
        {archivedPlans.length === 0 ? (
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
            No archived plans yet. Start a plan, track it, then end it whenever you are done.
          </Text>
        ) : (
          archivedPlans.map((plan) => (
            <View
              key={plan.id}
              style={{
                backgroundColor: theme.colors.surfaceMuted,
                borderRadius: theme.radius.md,
                gap: 6,
                padding: theme.spacing.md
              }}
            >
              <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "700" }}>
                {plan.title}
              </Text>
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
                {plan.archivedAtLabel} | {plan.completedTasks}/{plan.totalTasks} tasks closed
              </Text>
            </View>
          ))
        )}
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Source Reports
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          {sourceReportCount === 0
            ? "No source issues reported yet."
            : `${sourceReportCount} external recipe links have been flagged for review.`}
        </Text>
      </SectionCard>

      {!premium ? <SecondaryButton label="Premium Status" onPress={() => router.push("/paywall")} /> : null}
      <SecondaryButton label="Back To Planner" onPress={() => router.push("/planner")} />
      <SecondaryButton label="Manage Current Ingredients" onPress={() => router.push("/onboarding/premium")} />
      <SecondaryButton
        label={isBusy ? "Signing Out..." : "Sign Out"}
        onPress={() => {
          void signOut();
          router.replace("/");
        }}
        disabled={isBusy}
      />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
