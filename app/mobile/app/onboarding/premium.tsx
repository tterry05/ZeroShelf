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
  const { clearError, error, inventoryAttachment, inventoryInput, isBusy, premium, saveInventory, setInventoryAttachment, setInventoryInput, user } =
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
    if (!premium) {
      router.push("/paywall");
      return;
    }

    if (!user) {
      router.push("/onboarding/finalize");
      return;
    }

    const saved = await saveInventory();
    if (saved) {
      router.push("/onboarding/finalize");
    }
  }, [clearError, premium, saveInventory, user]);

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
        body="Current ingredients are a premium planning pass. When unlocked, ZeroShelf can use your real pantry to reduce leftovers."
      />

      {!premium ? (
        <SectionCard>
          <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
            Premium pantry entry
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }}>
            This is the paid upgrade path. Premium users can type a pantry list, upload a fridge photo, or add a short video walkthrough.
          </Text>
          <View style={{ gap: 8 }}>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
              - bulk ingredient entry
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
              - photo / video ingredient capture
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
              - pantry-aware recipe completion
            </Text>
          </View>
          <PrimaryButton
            label="Unlock Current Ingredients"
            onPress={() => {
              router.push("/paywall");
            }}
          />
          <SecondaryButton
            label="Skip For Now"
            onPress={() => {
              router.push("/onboarding/finalize");
            }}
          />
        </SectionCard>
      ) : (
        <>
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
              Select a clear pantry shot, fridge shot, or short video walkthrough. ZeroShelf will draft the ingredient list for confirmation.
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
        </>
      )}

      <View style={{ gap: theme.spacing.md }}>
        <PrimaryButton
          label={premium ? (user ? "Analyze Current Ingredients" : "Continue To Sign In") : "Unlock Current Ingredients"}
          onPress={() => {
            void handleContinue();
          }}
          disabled={isBusy || isPickingMedia || (premium && user ? !hasIngredients : false)}
        />
        <SecondaryButton
          label="Skip For Now"
          onPress={() => {
            router.push("/onboarding/finalize");
          }}
          disabled={isBusy || isPickingMedia}
        />
        {premium ? (
          <SecondaryButton
            label="Clear Current Ingredients"
            onPress={() => {
              setInventoryAttachment(null);
              setInventoryInput("");
            }}
            disabled={isBusy || isPickingMedia}
          />
        ) : null}
      </View>

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
