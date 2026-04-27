import type { ExpoConfig } from "expo/config";

const iosBundleIdentifier = process.env.IOS_BUNDLE_IDENTIFIER;
const androidPackage = process.env.ANDROID_PACKAGE_NAME;
const easProjectId = process.env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: "ZeroShelf",
  slug: "zeroshelf",
  scheme: "zeroshelf",
  version: "1.0.0",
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
      backgroundColor: "#F1EEE7"
    },
    ...(androidPackage ? { package: androidPackage } : {})
  },
  web: {
    bundler: "metro"
  },
  extra: {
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
