import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import React from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { ScreenHeader, SecondaryButton } from "@/components/ui";
import { savePreset } from "@/lib/api";
import { parseAuthRedirectUrl } from "@/lib/auth-url";
import { clearPendingOnboardingSetup, readPendingOnboardingSetup } from "@/lib/pending-onboarding-setup";
import { supabase } from "@/lib/supabase";
import { theme } from "@/lib/theme";

type AuthParams = {
  access_token?: string;
  code?: string;
  refresh_token?: string;
};

async function resolveAuthUrl(params: AuthParams) {
  const directUrl = await Linking.getInitialURL();
  if (directUrl) {
    return directUrl;
  }

  const queryParts = new URLSearchParams();
  if (params.code) {
    queryParts.set("code", params.code);
  }
  if (params.access_token) {
    queryParts.set("access_token", params.access_token);
  }
  if (params.refresh_token) {
    queryParts.set("refresh_token", params.refresh_token);
  }

  return queryParts.toString().length > 0 ? `zeroshelf://auth/callback?${queryParts.toString()}` : null;
}

export default function AuthCallbackRoute() {
  const params = useLocalSearchParams<AuthParams>();
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;

    async function finishAuth() {
      try {
        const url = await resolveAuthUrl({
          access_token: typeof params.access_token === "string" ? params.access_token : undefined,
          code: typeof params.code === "string" ? params.code : undefined,
          refresh_token: typeof params.refresh_token === "string" ? params.refresh_token : undefined
        });

        if (!url) {
          router.replace("/");
          return;
        }

        const { accessToken, code, error, errorCode, errorDescription, refreshToken } = parseAuthRedirectUrl(url);

        if (errorCode || error || errorDescription) {
          throw new Error(errorDescription ?? errorCode ?? error ?? "Unable to finish authentication.");
        }

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            throw exchangeError;
          }
        } else if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });
          if (sessionError) {
            throw sessionError;
          }
        }

        const pendingSetup = await readPendingOnboardingSetup();
        if (pendingSetup) {
          await savePreset(pendingSetup.preset);
          await clearPendingOnboardingSetup();
          if (active) {
            router.replace("/planner");
          }
          return;
        }

        if (active) {
          router.replace("/");
        }
      } catch (nextError) {
        if (!active) {
          return;
        }

        const message = nextError instanceof Error ? nextError.message : String(nextError);
        setError(message);
      }
    }

    void finishAuth();

    return () => {
      active = false;
    };
  }, [params.access_token, params.code, params.refresh_token]);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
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
        <ScreenHeader
          eyebrow="ZeroShelf"
          title="Finishing sign in."
          body="We’re returning you to ZeroShelf and restoring your session now."
        />
        {error ? (
          <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20, textAlign: "center" }}>
            {error}
          </Text>
        ) : (
          <ActivityIndicator color={theme.colors.primary} size="large" />
        )}
        {error ? <SecondaryButton label="Back To Start" onPress={() => router.replace("/")} /> : null}
      </View>
    </>
  );
}
