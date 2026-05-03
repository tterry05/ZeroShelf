import { router, Stack } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { PrimaryButton, ScreenHeader, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function WelcomeRoute() {
  const {
    authReady,
    clearError,
    error,
    isBusy,
    isSignedIn,
    preset,
    signInAsGuest,
    signInWithEmailPassword,
    signInWithGoogle,
    signOut,
    signUpWithEmailPassword
  } = useAppState();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [emailAuthMessage, setEmailAuthMessage] = React.useState<string | null>(null);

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
          title="Checking your session."
          body="Checking your saved session before starting the flow."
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
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Sign in with email
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
          Use an email and password if you want a direct account login. New accounts will get a verification email with a magic link.
        </Text>
        <View
          style={{
            backgroundColor: theme.colors.surfaceMuted,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.md,
            borderWidth: 1,
            padding: theme.spacing.md
          }}
        >
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            onChangeText={(value) => {
              setEmail(value);
              setEmailAuthMessage(null);
            }}
            placeholder="Email address"
            placeholderTextColor={theme.colors.textMuted}
            style={{
              color: theme.colors.text,
              fontSize: 16,
              paddingVertical: 6
            }}
            textContentType="emailAddress"
            value={email}
          />
          <View
            style={{
              backgroundColor: theme.colors.border,
              height: 1,
              marginVertical: theme.spacing.sm
            }}
          />
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(value) => {
              setPassword(value);
              setEmailAuthMessage(null);
            }}
            placeholder="Password"
            placeholderTextColor={theme.colors.textMuted}
            secureTextEntry
            style={{
              color: theme.colors.text,
              fontSize: 16,
              paddingVertical: 6
            }}
            textContentType="password"
            value={password}
          />
        </View>
        <View style={{ gap: theme.spacing.sm }}>
          <PrimaryButton
            label={isBusy ? "Signing In..." : "Sign In With Email"}
            onPress={() => {
              clearError();
              setEmailAuthMessage(null);
              void (async () => {
                const signedIn = await signInWithEmailPassword(email.trim(), password);
                if (signedIn) {
                  setEmailAuthMessage(null);
                }
              })();
            }}
            disabled={isBusy}
          />
          <SecondaryButton
            label={isBusy ? "Creating Account..." : "Create Account"}
            onPress={() => {
              clearError();
              setEmailAuthMessage(null);
              void (async () => {
                const result = await signUpWithEmailPassword(email.trim(), password);
                if (result.verificationSent) {
                  setEmailAuthMessage("Check your email for a verification link. Open it to finish creating your account.");
                } else if (result.signedIn) {
                  setEmailAuthMessage(null);
                }
              })();
            }}
            disabled={isBusy}
          />
        </View>
        {emailAuthMessage ? (
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
            {emailAuthMessage}
          </Text>
        ) : null}
      </SectionCard>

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
              const startedGuestMode = await signInAsGuest();
              if (startedGuestMode) {
                router.replace("/onboarding/preferences");
              }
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
