import type { ExpoConfig } from "expo/config";

const iosBundleIdentifier = process.env.IOS_BUNDLE_IDENTIFIER;
const androidPackage = process.env.ANDROID_PACKAGE_NAME;
const easProjectId = process.env.EAS_PROJECT_ID;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const revenueCatAppleApiKey = process.env.EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY;
const revenueCatGoogleApiKey = process.env.EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY;
const revenueCatEntitlementId = process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID;

const config: ExpoConfig = {
  name: "ZeroShelf",
  slug: "zeroshelf",
  scheme: "zeroshelf",
  version: "1.0.0",
  icon: "./assets/icon.png",
  orientation: "portrait",
  userInterfaceStyle: "light",
  plugins: ["expo-router", "expo-secure-store", "expo-web-browser"],
  experiments: {
    typedRoutes: true
  },
  ios: {
    supportsTablet: true,
    ...(iosBundleIdentifier ? { bundleIdentifier: iosBundleIdentifier } : {})
  },
  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon-foreground.png",
      monochromeImage: "./assets/adaptive-icon-monochrome.png",
      backgroundColor: "#F1EEE7"
    },
    ...(androidPackage ? { package: androidPackage } : {})
  },
  web: {
    bundler: "metro",
    favicon: "./assets/icon.png"
  },
  extra: {
    publicEnv: {
      supabaseUrl: supabaseUrl ?? null,
      supabasePublishableKey: supabasePublishableKey ?? null,
      revenueCatAppleApiKey: revenueCatAppleApiKey ?? null,
      revenueCatGoogleApiKey: revenueCatGoogleApiKey ?? null,
      revenueCatEntitlementId: revenueCatEntitlementId ?? null
    },
    ...(easProjectId
      ? {
          eas: {
            projectId: easProjectId
          }
        }
      : {})
  }
};

export default config;
