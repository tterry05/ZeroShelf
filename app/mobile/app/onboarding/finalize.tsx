import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { Metric, OnboardingProgress, PrimaryButton, SectionCard, SecondaryButton } from "@/components/ui";
import { savePendingOnboardingSetup } from "@/lib/pending-onboarding-setup";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function FinalizePresetRoute() {
  const { error, isBusy, preset, savePreset: savePresetFromState, signInWithEmailPassword, signUpWithEmailPassword, user } = useAppState();
  const isGuest = !user || Boolean((user as typeof user & { is_anonymous?: boolean }).is_anonymous || user.app_metadata?.provider === "anonymous");
  const [authMode, setAuthMode] = React.useState<"signIn" | "create">("signIn");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [verificationNote, setVerificationNote] = React.useState<string | null>(null);
  const needsPerson = preset.householdMembers.length === 0;

  const saveAndContinue = React.useCallback(async () => {
    if (needsPerson) {
      router.push("/onboarding/household");
      return;
    }

    const saved = await savePresetFromState();
    if (saved) {
      router.replace("/planner");
    }
  }, [needsPerson, savePresetFromState]);

  const handleSignIn = React.useCallback(async () => {
    setVerificationNote(null);
    const signedIn = await signInWithEmailPassword(email.trim(), password);
    if (signedIn) {
      await saveAndContinue();
    }
  }, [email, password, saveAndContinue, signInWithEmailPassword]);

  const handleCreateAccount = React.useCallback(async () => {
    setVerificationNote(null);

    const result = await signUpWithEmailPassword(email.trim(), password);
    if (result.signedIn) {
      await saveAndContinue();
      return;
    }

    if (result.verificationSent) {
      await savePendingOnboardingSetup(preset);
      setVerificationNote(
        result.accountAlreadyExists
          ? "That email already has an account. We resent the verification link. Open it to finish setup, or sign in below if you already verified."
          : "Check your email to verify the account. When you open the link, ZeroShelf will save this setup and continue."
      );
      return;
    }

    if (result.accountAlreadyExists) {
      setVerificationNote("That email already has an account. Try signing in below, or ask Supabase to resend the verification email.");
    }
  }, [email, password, preset, saveAndContinue, signUpWithEmailPassword]);

  const authActionLabel =
    authMode === "signIn"
      ? isBusy
        ? "Signing In..."
        : "Sign In & Save Setup"
      : isBusy
        ? "Creating Account..."
        : "Create Account & Save Setup";
  const authHelperText =
    authMode === "signIn"
      ? "Use this if you already started with ZeroShelf before. We will attach the saved setup to your existing account."
      : "Use this if you are new or want a fresh account. ZeroShelf will save the setup and send a verification email when needed.";

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Finalize Preset" }} />
      <OnboardingProgress
        currentStep={5}
        label="Finish"
        totalSteps={5}
        title="Finish with the right account"
        body="Review the plan summary, then choose whether to sign in or create a fresh account before we save everything."
      />

      <SectionCard>
        <View style={{ gap: theme.spacing.sm }}>
          <Text selectable style={{ color: theme.colors.primary, fontSize: 12, fontWeight: "800", letterSpacing: 1 }}>
            PRESET SNAPSHOT
          </Text>
          <Text selectable style={{ color: theme.colors.text, fontSize: 32, fontWeight: "800", lineHeight: 36 }}>
            {preset.name}
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            This setup is already shaped around your household, prep limit, and meal targets. Save it to keep the planner consistent later.
          </Text>
        </View>

        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Horizon" value={`${preset.horizonDays} days`} />
          <Metric label="Recipes" value={`${preset.targetRecipeCount}`} />
          <Metric label="People" value={`${preset.householdMembers.length}`} accent />
        </View>

        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Filters: {preset.cuisines.length > 0 ? preset.cuisines.join(", ") : "no cuisine filters"} | Max prep{" "}
          {preset.maxPrepMinutes} min
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Meals: {preset.mealTargets.breakfast.meals} breakfast, {preset.mealTargets.lunch.meals} lunch,{" "}
          {preset.mealTargets.dinner.meals} dinner.
        </Text>
        {needsPerson ? (
          <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
            Add at least one person before saving this setup.
          </Text>
        ) : null}
      </SectionCard>

      {isGuest ? (
        <>
          <SectionCard>
            <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
              Choose account mode
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              Sign in if you already have an account. Create a new one if this is the first time you are saving a setup.
            </Text>
            <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
              <Pressable
                onPress={() => setAuthMode("signIn")}
                style={{
                  backgroundColor: authMode === "signIn" ? theme.colors.primarySoft : theme.colors.surface,
                  borderColor: authMode === "signIn" ? theme.colors.primary : theme.colors.border,
                  borderRadius: theme.radius.md,
                  borderWidth: 1,
                  flex: 1,
                  minHeight: 48,
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: 12
                }}
              >
                <Text
                  selectable
                  style={{
                    color: authMode === "signIn" ? theme.colors.primary : theme.colors.textMuted,
                    fontSize: 14,
                    fontWeight: "800",
                    textAlign: "center"
                  }}
                >
                  Sign in
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setAuthMode("create")}
                style={{
                  backgroundColor: authMode === "create" ? theme.colors.primarySoft : theme.colors.surface,
                  borderColor: authMode === "create" ? theme.colors.primary : theme.colors.border,
                  borderRadius: theme.radius.md,
                  borderWidth: 1,
                  flex: 1,
                  minHeight: 48,
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: 12
                }}
              >
                <Text
                  selectable
                  style={{
                    color: authMode === "create" ? theme.colors.primary : theme.colors.textMuted,
                    fontSize: 14,
                    fontWeight: "800",
                    textAlign: "center"
                  }}
                >
                  Create account
                </Text>
              </Pressable>
            </View>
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
              <View style={{ backgroundColor: theme.colors.border, height: 1 }} />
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
              label={authActionLabel}
              onPress={() => {
                void (authMode === "signIn" ? handleSignIn() : handleCreateAccount());
              }}
              disabled={isBusy || needsPerson || email.trim().length === 0 || password.length < 6}
            />
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
              {authHelperText}
            </Text>
          </SectionCard>

          <SectionCard>
            <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
              What happens next
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              1. We save your setup.
              {"\n"}2. If the account needs verification, we send the link to your inbox.
              {"\n"}3. When you open it, ZeroShelf continues into the planner with your choices intact.
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
              If you already tried to create this account, this step can resend the verification email.
            </Text>
          </SectionCard>
        </>
      ) : (
        <PrimaryButton
          label={isBusy ? "Working..." : "Save Setup & Start Selecting"}
          onPress={() => {
            void saveAndContinue();
          }}
          disabled={isBusy}
        />
      )}

      {verificationNote ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 17, fontWeight: "800" }}>
            Verification sent
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
            {verificationNote}
          </Text>
          <SecondaryButton label="Back To Start" onPress={() => router.replace("/")} />
        </SectionCard>
      ) : null}

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
