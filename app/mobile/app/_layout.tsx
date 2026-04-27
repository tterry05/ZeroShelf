import { Stack } from "expo-router";
import React from "react";
import { StatusBar } from "expo-status-bar";

import { AppStateProvider } from "@/state/app-state";

export default function RootLayout() {
  return (
    <AppStateProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerLargeTitle: false
        }}
      />
    </AppStateProvider>
  );
}
