import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { PrimaryButton, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

export default function ActivePlanRoute() {
  const { activePlan, completedTaskIds, error, finishPlanEarly, isBusy, planDetails, toggleTask } = useAppState();

  if (!planDetails || !activePlan) {
    return (
      <ScrollView
        contentContainerStyle={{
          backgroundColor: theme.colors.background,
          gap: theme.spacing.lg,
          padding: theme.spacing.lg
        }}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Stack.Screen options={{ title: "Active Plan" }} />
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16, lineHeight: 24 }}>
          Start a finalized plan to track progress here.
        </Text>
      </ScrollView>
    );
  }

  const progressIndex = Math.min(completedTaskIds.length, Math.max(0, planDetails.blocks.length - 1));
  const nextBlock = planDetails.blocks[progressIndex] ?? planDetails.blocks[0];

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Active Plan" }} />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 40, fontWeight: "800", letterSpacing: -1.2 }}>
          Active: {planDetails.title}
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 16 }}>
          Progress is relative. You are tracking the sequence, not obeying calendar dates.
        </Text>
        <Text selectable style={{ color: theme.colors.primary, fontSize: 34, fontWeight: "800" }}>
          {completedTaskIds.length} / {planDetails.tasks.length} Tasks Done
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 30, fontWeight: "700" }}>
          Next Meal Block
        </Text>
        <Text selectable style={{ color: theme.colors.primary, fontSize: 12, fontWeight: "700", letterSpacing: 1 }}>
          {nextBlock.label.toUpperCase()}
        </Text>
        <Text selectable style={{ color: theme.colors.text, fontSize: 26, fontWeight: "700" }}>
          {nextBlock.recipeTitle}
        </Text>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 30, fontWeight: "700" }}>
          Action Items
        </Text>
        {planDetails.tasks.map((task) => {
          const done = completedTaskIds.includes(task.id);
          return (
            <Pressable
              key={task.id}
              onPress={() => {
                void toggleTask(task.id);
              }}
              style={{
                backgroundColor: done ? theme.colors.surfaceMuted : theme.colors.surface,
                borderColor: done ? theme.colors.primary : theme.colors.border,
                borderRadius: theme.radius.md,
                borderWidth: 1,
                gap: 4,
                padding: theme.spacing.md
              }}
            >
              <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "700", textDecorationLine: done ? "line-through" : "none" }}>
                {task.title}
              </Text>
              <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
                {task.detail}
              </Text>
            </Pressable>
          );
        })}
      </SectionCard>

      <PrimaryButton
        label={isBusy ? "Updating..." : "Finish Plan Early"}
        onPress={() => {
          void (async () => {
            await finishPlanEarly();
            router.push("/account");
          })();
        }}
        disabled={isBusy}
      />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
