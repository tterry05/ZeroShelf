import { router, Stack } from "expo-router";
import React from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { Metric, PrimaryButton, ScreenHeader, SectionCard, SecondaryButton } from "@/components/ui";
import { savePendingOnboardingSetup } from "@/lib/pending-onboarding-setup";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function FinalizePresetRoute() {
  const { error, isBusy, preset, savePreset: savePresetFromState, signUpWithEmailPassword, user } = useAppState();
  const isGuest = !user || Boolean((user as typeof user & { is_anonymous?: boolean }).is_anonymous || user.app_metadata?.provider === "anonymous");
  const [pendingSaveAfterVerify, setPendingSaveAfterVerify] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [verificationNote, setVerificationNote] = React.useState<string | null>(null);
  const needsPerson = preset.householdMembers.length === 0;

  React.useEffect(() => {
    if (!pendingSaveAfterVerify || !user) {
      return;
    }

    setPendingSaveAfterVerify(false);
    void (async () => {
      if (needsPerson) {
        router.push("/onboarding/household");
        return;
      }

      const saved = await savePresetFromState();
      if (saved) {
        router.replace("/planner");
      }
    })();
  }, [needsPerson, pendingSaveAfterVerify, savePresetFromState, user]);

  const handleCreateAccount = React.useCallback(async () => {
    setVerificationNote(null);

    const result = await signUpWithEmailPassword(email.trim(), password);
    if (result.signedIn) {
      const saved = await savePresetFromState();
      if (saved) {
        router.replace("/planner");
      }
      return;
    }

    if (result.verificationSent) {
      await savePendingOnboardingSetup(preset);
      setPendingSaveAfterVerify(true);
      setVerificationNote("Check your email to verify the account. When you open the link, ZeroShelf will save this setup and continue.");
    }
  }, [email, password, preset, savePresetFromState, signUpWithEmailPassword]);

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
      <ScreenHeader
        eyebrow="Almost Done"
        title="Finalize your setup"
        body="This is the last step. Once you finish, ZeroShelf saves the reusable preset and moves you into the planner."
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
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
            Create your account now
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            Enter an email and password now that onboarding is complete. If email verification is required, ZeroShelf will save this setup after you open the verification link.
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
            Account creation is only available here, after the onboarding flow is complete.
          </Text>
        </SectionCard>
      ) : null}

      {!isGuest ? (
        <PrimaryButton
          label={isBusy ? "Working..." : "Save Setup & Start Selecting"}
          onPress={() => {
            void (async () => {
              if (needsPerson) {
                router.push("/onboarding/household");
                return;
              }

              const saved = await savePresetFromState();
              if (saved) {
                router.replace("/planner");
              }
            })();
          }}
          disabled={isBusy}
        />
      ) : null}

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
