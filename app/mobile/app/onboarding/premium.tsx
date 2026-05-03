import { router, Stack } from "expo-router";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import { OnboardingProgress, PrimaryButton, ScreenHeader, SecondaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

async function selectInventoryMedia() {
  const result = await ImagePicker.launchImageLibraryAsync({
    allowsEditing: false,
    mediaTypes: ImagePicker.MediaTypeOptions.All,
    quality: 0.85
  });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const mimeType =
    asset.mimeType ??
    (asset.type === "video"
      ? "video/mp4"
      : asset.type === "image"
        ? "image/jpeg"
        : "application/octet-stream");
  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: "base64"
  });

  return {
    base64,
    kind: asset.type === "video" ? ("video" as const) : ("image" as const),
    mimeType,
    name: asset.fileName ?? null,
    uri: asset.uri
  };
}

export default function PremiumIngredientsRoute() {
  const { clearError, error, inventoryAttachment, inventoryInput, isBusy, saveInventory, setInventoryAttachment, setInventoryInput, user } =
    useAppState();

  const [isPickingMedia, setIsPickingMedia] = React.useState(false);
  const hasIngredients = inventoryInput.trim().length > 0 || Boolean(inventoryAttachment);

  const attachmentLabel = inventoryAttachment
    ? inventoryAttachment.name ?? (inventoryAttachment.kind === "video" ? "Video ready to review" : "Photo ready to review")
    : null;

  const handlePickMedia = React.useCallback(async () => {
    clearError();
    setIsPickingMedia(true);
    try {
      const nextAttachment = await selectInventoryMedia();
      if (nextAttachment) {
        setInventoryAttachment(nextAttachment);
      }
    } catch (nextError) {
      setInventoryAttachment(null);
      console.warn("inventory_media_pick_failed", nextError);
    } finally {
      setIsPickingMedia(false);
    }
  }, [clearError, setInventoryAttachment]);

  const handleContinue = React.useCallback(async () => {
    clearError();
    if (!user) {
      router.push("/onboarding/finalize");
      return;
    }

    const saved = await saveInventory();
    if (saved) {
      router.push("/onboarding/finalize");
    }
  }, [clearError, saveInventory, user]);

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Current Ingredients" }} />
      <OnboardingProgress currentStep={4} label="Ingredients" totalSteps={5} />

      <ScreenHeader
        title="Double-check current ingredients"
        body="Keep this list separate from your preset. You can stage it now, then confirm it with Gemini after you sign in."
      />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Describe what is in the kitchen
        </Text>
        <View
          style={{
            backgroundColor: theme.colors.surfaceMuted,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.md,
            borderWidth: 1,
            minHeight: 220,
            padding: theme.spacing.md
          }}
        >
          <TextInput
            multiline
            onChangeText={setInventoryInput}
            placeholder="2 lbs chicken breast, half bag spinach, open jar of pesto, 1 bunch cilantro..."
            placeholderTextColor={theme.colors.textMuted}
            style={{
              color: theme.colors.text,
              fontFamily: "monospace",
              fontSize: 15,
              lineHeight: 24,
              minHeight: 190,
              textAlignVertical: "top"
            }}
            value={inventoryInput}
          />
        </View>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
          Use this field for a rough list if you already know part of it. You can still add a photo or video below.
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Upload a photo or video
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Select a clear pantry shot, fridge shot, or short video walkthrough. We will use Gemini vision to draft the ingredient list for confirmation.
        </Text>
        <PrimaryButton
          label={isPickingMedia ? "Opening Gallery..." : "Upload Photo / Video"}
          onPress={() => {
            void handlePickMedia();
          }}
          disabled={isPickingMedia || isBusy}
        />
        {inventoryAttachment ? (
          <View
            style={{
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              gap: theme.spacing.sm,
              overflow: "hidden",
              padding: theme.spacing.md
            }}
          >
            {inventoryAttachment.kind === "image" ? (
              <Image
                source={{ uri: inventoryAttachment.uri }}
                style={{
                  borderRadius: theme.radius.md,
                  height: 180,
                  width: "100%"
                }}
              />
            ) : null}
            <Text selectable style={{ color: theme.colors.text, fontSize: 16, fontWeight: "700" }}>
              {attachmentLabel}
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 20 }}>
              {inventoryAttachment.kind === "video"
                ? "Video uploads are analyzed for visible ingredients, then you confirm the parsed result."
                : "Photo uploads are analyzed for visible ingredients, then you confirm the parsed result."}
            </Text>
          </View>
        ) : null}
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 16, fontWeight: "700" }}>
          Review note
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
          Current ingredients stay separate from presets. That means a recipe preset reset can happen later without forcing you to rebuild this list from scratch.
        </Text>
      </SectionCard>

      <View style={{ gap: theme.spacing.md }}>
        <PrimaryButton
          label={user ? "Analyze Current Ingredients" : "Continue To Sign In"}
          onPress={() => {
            void handleContinue();
          }}
          disabled={isBusy || isPickingMedia || (user ? !hasIngredients : false)}
        />
        <SecondaryButton
          label="Skip For Now"
          onPress={() => {
            router.push("/onboarding/finalize");
          }}
          disabled={isBusy || isPickingMedia}
        />
        <SecondaryButton
          label="Clear Current Ingredients"
          onPress={() => {
            setInventoryAttachment(null);
            setInventoryInput("");
          }}
          disabled={isBusy || isPickingMedia}
        />
      </View>

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
