import { router, Stack } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { PrimaryButton, ScreenHeader, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

function HeroLine({
  step,
  title,
  body
}: {
  body: string;
  step: string;
  title: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
      <Text selectable style={{ color: theme.colors.primary, fontSize: 13, fontWeight: "900", letterSpacing: 1.2, width: 28 }}>
        {step}
      </Text>
      <View style={{ flex: 1, gap: 4 }}>
        <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
          {title}
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 18 }}>
          {body}
        </Text>
      </View>
    </View>
  );
}

export default function WelcomeRoute() {
  const { authReady, clearError, error, isBusy, isSignedIn, preset, signInAsGuest, signInWithEmailPassword, signOut } = useAppState();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  if (!authReady) {
    return (
      <View
        style={{
          alignItems: "center",
          backgroundColor: theme.colors.background,
          flex: 1,
          justifyContent: "center",
          padding: theme.spacing.lg
        }}
      >
        <View
          style={{
            alignItems: "center",
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: 28,
            borderWidth: 1,
            gap: theme.spacing.lg,
            maxWidth: 340,
            padding: theme.spacing.xl,
            width: "100%"
          }}
        >
          <View
            style={{
              backgroundColor: theme.colors.primarySoft,
              borderColor: theme.colors.primary,
              borderRadius: 999,
              borderWidth: 1,
              padding: 12
            }}
          >
            <Image source={require("../assets/icon.png")} style={{ borderRadius: 18, height: 72, width: 72 }} />
          </View>
          <ScreenHeader eyebrow="ZeroShelf" title="Checking your session" body="Restoring your saved state before we decide where to send you." />
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20, textAlign: "center" }}>
            This keeps cached sessions from dropping you into the wrong place while auth settles.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg,
        paddingBottom: theme.spacing.xl
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ headerShown: false }} />

      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: 32,
          borderWidth: 1,
          gap: theme.spacing.lg,
          overflow: "hidden",
          padding: theme.spacing.lg,
          position: "relative"
        }}
      >
        <View
          style={{
            backgroundColor: theme.colors.primarySoft,
            borderRadius: 999,
            height: 220,
            opacity: 0.75,
            position: "absolute",
            right: -90,
            top: -120,
            width: 220
          }}
        />
        <View
          style={{
            backgroundColor: theme.colors.accentSoft,
            borderRadius: 999,
            bottom: -110,
            height: 240,
            left: -120,
            opacity: 0.9,
            position: "absolute",
            width: 240
          }}
        />

        <View style={{ gap: theme.spacing.md }}>
          <View
            style={{
              alignSelf: "flex-start",
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: 999,
              borderWidth: 1,
              paddingHorizontal: 12,
              paddingVertical: 8
            }}
          >
            <Text selectable style={{ color: theme.colors.primary, fontSize: 12, fontWeight: "900", letterSpacing: 1.2 }}>
              ZERO SHELF
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: theme.spacing.md, alignItems: "center" }}>
            <View
              style={{
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderRadius: 24,
                borderWidth: 1,
                padding: 12
              }}
            >
              <Image source={require("../assets/icon.png")} style={{ borderRadius: 16, height: 72, width: 72 }} />
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Text
                selectable
                style={{
                  color: theme.colors.text,
                  fontSize: 36,
                  fontWeight: "900",
                  letterSpacing: -0.6,
                  lineHeight: 38
                }}
              >
                Meals planned around what you already have.
              </Text>
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
                Start as a guest, finish the setup, then attach it to an account only when you are ready. Returning users can sign in immediately.
              </Text>
            </View>
          </View>
        </View>

        <View style={{ gap: theme.spacing.md }}>
          <HeroLine
            step="01"
            title="Guest first, not guest forever"
            body="Use guest mode to move through onboarding quickly. The app keeps your setup intact while you decide whether to create an account."
          />
          <HeroLine
            step="02"
            title="Returning users sign in here"
            body="If you already have an account, use email and password to pull your saved setup back into this session."
          />
          <HeroLine
            step="03"
            title="Save once, plan from there"
            body="We keep the flow simple: choose your preferences, confirm the household, then save the final preset."
          />
        </View>
      </View>

      {!isSignedIn ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 24, fontWeight: "900" }}>
            Returning users
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            Sign in to continue an existing account and pick up the saved preset without rebuilding it.
          </Text>
          <View
            style={{
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              gap: theme.spacing.sm,
              padding: theme.spacing.md
            }}
          >
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor={theme.colors.textMuted}
              style={{ color: theme.colors.text, fontSize: 16, paddingVertical: 6 }}
              textContentType="emailAddress"
              value={email}
            />
            <View style={{ backgroundColor: theme.colors.border, height: 1, marginVertical: theme.spacing.sm }} />
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={theme.colors.textMuted}
              secureTextEntry
              style={{ color: theme.colors.text, fontSize: 16, paddingVertical: 6 }}
              textContentType="password"
              value={password}
            />
          </View>
          <PrimaryButton
            label={isBusy ? "Signing In..." : "Sign In"}
            onPress={() => {
              clearError();
              void signInWithEmailPassword(email.trim(), password);
            }}
            disabled={isBusy || email.trim().length === 0 || password.length < 6}
          />
        </SectionCard>
      ) : null}

      {!isSignedIn ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "900" }}>
            New here?
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            Continue as a guest to finish onboarding now. We will let you create the account at the end, after the preset is already built.
          </Text>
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
        </SectionCard>
      ) : null}

      {isSignedIn ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "900" }}>
            Continue your setup
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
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
