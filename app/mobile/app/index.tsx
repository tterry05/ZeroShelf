import { router, Stack } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { Metric, PrimaryButton, ScreenHeader, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState, useUserLabel } from "@/state/app-state";

export default function WelcomeRoute() {
  const { authReady, clearError, error, isBusy, isSignedIn, preset, signInAsGuest, signInWithGoogle, signOut } = useAppState();
  const userLabel = useUserLabel();

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        flexGrow: 1,
        gap: theme.spacing.lg,
        justifyContent: "center",
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ headerShown: false }} />

      <View style={{ alignItems: "center", gap: theme.spacing.md }}>
        <Image
          source={require("../assets/icon.png")}
          style={{
            borderColor: theme.colors.border,
            borderRadius: 8,
            borderWidth: 1,
            height: 72,
            width: 72
          }}
        />
        <ScreenHeader
          eyebrow="ZeroShelf"
          title="Plan meals around the food already in play."
          body="Build a package-aware recipe set from hosted snapshots, source quality, and the ingredients you own."
        />
      </View>

      <SectionCard>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Catalog" value="Hosted" accent />
          <Metric label="Mode" value="Meals" />
          <Metric label="Waste" value="Lower" />
        </View>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
          Already signed in sessions restore automatically. Use Account to sign out, or sign out below if an old session was restored.
        </Text>
      </SectionCard>

      {isSignedIn ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "800" }}>
            Restoring {userLabel}
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
            A cached session exists. Choose where to continue, or sign out if this is not the session you want.
          </Text>
          <PrimaryButton
            label={preset.id ? "Continue To Planner" : "Continue Setup"}
            onPress={() => router.push(preset.id ? "/planner" : "/onboarding/preferences")}
            disabled={isBusy}
          />
          <SecondaryButton
            label={isBusy ? "Signing Out..." : "Sign Out Of Cached Session"}
            onPress={() => {
              void signOut();
            }}
            disabled={isBusy}
          />
        </SectionCard>
      ) : null}

      <View style={{ gap: theme.spacing.md }}>
        <PrimaryButton
          label={!authReady ? "Checking Session..." : isBusy ? "Starting Session..." : "Sign In With Google"}
          onPress={() => {
            clearError();
            void signInWithGoogle();
          }}
          disabled={!authReady || isBusy}
        />
        <SecondaryButton
          label={!authReady ? "Please Wait" : isBusy ? "Please Wait" : "Continue As Guest"}
          onPress={() => {
            clearError();
            void signInAsGuest();
          }}
          disabled={!authReady || isBusy}
        />
      </View>

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20, textAlign: "center" }}>
          {error}
        </Text>
      ) : null}

      <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20, textAlign: "center" }}>
        By continuing, you agree to the current ZeroShelf terms and privacy policy.
      </Text>
    </ScrollView>
  );
}
