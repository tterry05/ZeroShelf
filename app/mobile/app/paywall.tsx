import { router, Stack } from "expo-router";
import * as Linking from "expo-linking";
import React from "react";
import { ScrollView, Text, View } from "react-native";

import { PrimaryButton, SectionCard, SecondaryButton } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function PaywallRoute() {
  const { error, freePlanUsed, premium, premiumCheckoutUrl } = useAppState();

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Premium" }} />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.primary, fontSize: 13, fontWeight: "700", letterSpacing: 1 }}>
          PREMIUM UPGRADE
        </Text>
        <Text selectable style={{ color: theme.colors.text, fontSize: 40, fontWeight: "800", letterSpacing: -1.2 }}>
          Keep Completing Plans After The Free First One
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          Premium keeps the same recipe-picking flow but unlocks pantry-aware completions and removes the one-plan cap.
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 28, fontWeight: "700" }}>
          What Premium Unlocks
        </Text>
        <View style={{ gap: 10 }}>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
            - current-ingredient bulk entry
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
            - pantry-aware recipe completion
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
            - more completed plans beyond the first free one
          </Text>
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "700" }}>
          Current Access
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          {premium
            ? "Your entitlement is already premium."
            : freePlanUsed
              ? "Your free completed plan has been used. The next completion requires premium."
              : "Your free completed plan is still available."}
        </Text>
        {!premium && !premiumCheckoutUrl ? (
          <Text selectable style={{ color: theme.colors.warning, fontSize: 14, lineHeight: 20 }}>
            Add `EXPO_PUBLIC_PREMIUM_CHECKOUT_URL` to open a live checkout flow from this screen.
          </Text>
        ) : null}
      </SectionCard>

      <PrimaryButton
        label={premium ? "Premium Active" : "Open Premium Checkout"}
        onPress={() => {
          if (!premiumCheckoutUrl || premium) {
            return;
          }

          void Linking.openURL(premiumCheckoutUrl);
        }}
        disabled={premium || !premiumCheckoutUrl}
      />
      <SecondaryButton label="Keep Free Flow" onPress={() => router.back()} />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
