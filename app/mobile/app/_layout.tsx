import "expo-dev-client";
import { router, Stack, usePathname } from "expo-router";
import React from "react";
import { StatusBar } from "expo-status-bar";

import { AppErrorBoundary } from "@/components/app-error-boundary";
import { markScreen } from "@/lib/agent-logger";
import { AppStateProvider, useAppState } from "@/state/app-state";

function NavigationTrace() {
  const pathname = usePathname();
  const { authReady, isSignedIn } = useAppState();

  React.useEffect(() => {
    markScreen(pathname);
  }, [pathname]);

  React.useEffect(() => {
    if (!authReady || pathname === "/" || pathname.startsWith("/onboarding") || pathname.startsWith("/auth/callback")) {
      return;
    }

    if (!isSignedIn) {
      router.replace("/");
    }
  }, [authReady, isSignedIn, pathname]);

  return null;
}

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <AppStateProvider>
        <NavigationTrace />
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerLargeTitle: false
          }}
        />
      </AppStateProvider>
    </AppErrorBoundary>
  );
}
