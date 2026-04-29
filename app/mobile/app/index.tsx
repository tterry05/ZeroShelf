import { router, Stack } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { PrimaryButton, SecondaryButton } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function WelcomeRoute() {
  const { authReady, clearError, error, isBusy, isSignedIn, preset, signInAsGuest, signInWithGoogle } = useAppState();

  React.useEffect(() => {
    if (!authReady || !isSignedIn) {
      return;
    }

    router.replace(preset.id ? "/planner" : "/onboarding/preferences");
  }, [authReady, isSignedIn, preset.id]);

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        flexGrow: 1,
        gap: theme.spacing.xl,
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
            borderRadius: 20,
            height: 86,
            width: 86
          }}
        />
        <Text selectable style={{ color: theme.colors.text, fontSize: 42, fontWeight: "800", letterSpacing: 0 }}>
          ZeroShelf
        </Text>
        <Text selectable style={{ color: theme.colors.text, fontSize: 36, fontWeight: "700", textAlign: "center" }}>
          Stop Wasting.{"\n"}Start Planning.
        </Text>
        <Text
          selectable
          style={{
            color: theme.colors.textMuted,
            fontSize: 18,
            lineHeight: 28,
            maxWidth: 320,
            textAlign: "center"
          }}
        >
          Precision recipe sets that help fewer ingredients get stranded after you shop.
        </Text>
      </View>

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
        By continuing, you agree to our Terms and Privacy Policy.
      </Text>
    </ScrollView>
  );
}
