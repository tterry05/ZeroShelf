import { router, Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { Metric, OnboardingProgress, PrimaryButton, SectionCard, SecondaryButton } from "@/components/ui";
import { savePendingOnboardingSetup } from "@/lib/pending-onboarding-setup";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function FinalizePresetRoute() {
  const { error, isBusy, preset, savePreset: savePresetFromState, signInWithEmailPassword, signUpWithEmailPassword, user } = useAppState();
  const isGuest = !user || Boolean((user as typeof user & { is_anonymous?: boolean }).is_anonymous || user.app_metadata?.provider === "anonymous");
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
        title="Finalize your setup"
        body="Review the plan summary, then either sign in or create a new account to save it."
      />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
          PRESET SNAPSHOT
        </Text>
        <Text selectable style={{ color: theme.colors.text, fontSize: 32, fontWeight: "700" }}>
          {preset.name}
        </Text>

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
              Sign in to an existing account
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              If you already started before, sign in here so this setup can be saved to that account.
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
              label={isBusy ? "Signing In..." : "Sign In & Save Setup"}
              onPress={() => {
                void handleSignIn();
              }}
              disabled={isBusy || needsPerson || email.trim().length === 0 || password.length < 6}
            />
          </SectionCard>

          <SectionCard>
            <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
              Create a new account
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
              If you are new, create the account only after onboarding is complete. We will save this setup and send a verification email if needed.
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
              label={isBusy ? "Creating Account..." : "Create Account & Save Setup"}
              onPress={() => {
                void handleCreateAccount();
              }}
              disabled={isBusy || needsPerson || email.trim().length === 0 || password.length < 6}
            />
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
