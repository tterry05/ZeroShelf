import { Stack, usePathname } from "expo-router";
import React from "react";
import { StatusBar } from "expo-status-bar";

import { AppErrorBoundary } from "@/components/app-error-boundary";
import { markScreen } from "@/lib/agent-logger";
import { AppStateProvider } from "@/state/app-state";

function NavigationTrace() {
  const pathname = usePathname();

  React.useEffect(() => {
    markScreen(pathname);
  }, [pathname]);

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
