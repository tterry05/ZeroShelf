import { router, Stack } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { PrimaryButton, ScreenHeader, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function WelcomeRoute() {
  const { authReady, clearError, error, isBusy, isSignedIn, preset, signInAsGuest, signInWithGoogle, signOut } = useAppState();

  if (!authReady) {
    return (
      <View
        style={{
          alignItems: "center",
          backgroundColor: theme.colors.background,
          flex: 1,
          gap: theme.spacing.lg,
          justifyContent: "center",
          padding: theme.spacing.lg
        }}
      >
        <Image source={require("../assets/icon.png")} style={{ height: 88, width: 88 }} />
        <ScreenHeader
          eyebrow="ZeroShelf"
          title="Opening your shelf."
          body="Checking for a saved account before starting the flow."
        />
      </View>
    );
  }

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
          title="Plan meals around what you already have."
          body="Keep current ingredients separate from your saved preset, then build a meal plan that trims waste instead of piling on more."
        />
      </View>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
          Start as a guest if you want to move fast. You can sign in later when you are ready to keep the setup.
        </Text>
      </SectionCard>

      {isSignedIn ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "800" }}>
            Continue your setup
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
            Your saved preset is ready. Open the planner or keep adjusting onboarding details.
          </Text>
          <PrimaryButton
            label={preset.id ? "Continue To Planner" : "Continue Setup"}
            onPress={() => router.push(preset.id ? "/planner" : "/onboarding/preferences")}
            disabled={isBusy}
          />
          <SecondaryButton label={isBusy ? "Signing Out..." : "Sign Out"} onPress={() => void signOut()} disabled={isBusy} />
        </SectionCard>
      ) : null}

      <View style={{ gap: theme.spacing.md }}>
        <PrimaryButton
          label={isBusy ? "Starting Session..." : "Sign In / Create Account"}
          onPress={() => {
            clearError();
            void signInWithGoogle();
          }}
          disabled={isBusy}
        />
        <SecondaryButton
          label={isBusy ? "Please Wait" : "Continue As Guest"}
          onPress={() => {
            clearError();
            void (async () => {
              await signInAsGuest();
              router.replace("/onboarding/preferences");
            })();
          }}
          disabled={isBusy}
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
