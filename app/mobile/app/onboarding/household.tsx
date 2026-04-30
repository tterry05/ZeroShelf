import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Metric, OnboardingProgress, PrimaryButton, ScreenHeader, SectionCard } from "@/components/ui";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

const mealLabels = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner"
} as const;

const appetiteNames = {
  1: "Light Grazer",
  2: "Small Plate",
  3: "Balanced",
  4: "Hungry",
  5: "Power Eater"
} as const;

function Stepper({
  label,
  value,
  onDecrement,
  onIncrement,
  suffix
}: {
  label: string;
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
  suffix?: string;
}) {
  return (
    <View style={{ flex: 1, gap: 8, minWidth: 132 }}>
      <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, fontWeight: "800", letterSpacing: 0.4 }}>
        {label}
      </Text>
      <View
        style={{
          alignItems: "center",
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          flexDirection: "row",
          justifyContent: "space-between",
          overflow: "hidden"
        }}
      >
        <Pressable onPress={onDecrement} style={{ paddingHorizontal: 14, paddingVertical: 12 }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "800" }}>
            -
          </Text>
        </Pressable>
        <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontVariant: ["tabular-nums"], fontWeight: "800" }}>
          {value}
          {suffix ? ` ${suffix}` : ""}
        </Text>
        <Pressable onPress={onIncrement} style={{ paddingHorizontal: 14, paddingVertical: 12 }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "800" }}>
            +
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function OptionRow<T extends string>({
  options,
  value,
  onChange
}: {
  options: Array<{ label: string; value: T }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={{
              backgroundColor: active ? theme.colors.primarySoft : theme.colors.surface,
              borderColor: active ? theme.colors.primary : theme.colors.border,
              borderRadius: 999,
              borderWidth: 1,
              paddingHorizontal: 12,
              paddingVertical: 8
            }}
          >
            <Text selectable style={{ color: active ? theme.colors.primary : theme.colors.text, fontSize: 13, fontWeight: "800" }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function HouseholdRoute() {
  const {
    addHouseholdMember,
    error,
    preset,
    removeHouseholdMember,
    setHorizonWeeks,
    setMealTarget,
    updateHouseholdMember
  } = useAppState();
  const weeks = Math.round(preset.horizonDays / 7);

  return (
    <ScrollView
      contentContainerStyle={{
        backgroundColor: theme.colors.background,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg
      }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: "Household Setup" }} />
      <OnboardingProgress currentStep={2} label="Plan Size" totalSteps={5} />

      <ScreenHeader
        title="Define Your Plan Size"
        body="Set the planning horizon, the number of meals you want covered, and how many unique recipes should create those meals."
      />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Planning Horizon
        </Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
          {[1, 2, 3, 4].map((option) => {
            const active = weeks === option;
            return (
              <Pressable
                key={option}
                onPress={() => setHorizonWeeks(option)}
                style={{
                  alignItems: "center",
                  backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                  borderRadius: theme.radius.md,
                  borderWidth: 1,
                  flex: 1,
                  paddingVertical: 14
                }}
              >
                <Text selectable style={{ color: active ? "white" : theme.colors.text, fontSize: 16, fontWeight: "900" }}>
                  {option}
                </Text>
                <Text selectable style={{ color: active ? "white" : theme.colors.textMuted, fontSize: 11, fontWeight: "700" }}>
                  {option === 1 ? "week" : "weeks"}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Meal Targets
        </Text>
        {(Object.keys(mealLabels) as Array<keyof typeof mealLabels>).map((meal) => (
          <View key={meal} style={{ gap: theme.spacing.sm }}>
            <Text selectable style={{ color: theme.colors.text, fontSize: 17, fontWeight: "800" }}>
              {mealLabels[meal]}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
              <Stepper
                label="Target meals"
                value={preset.mealTargets[meal].meals}
                onDecrement={() => setMealTarget(meal, "meals", preset.mealTargets[meal].meals - 1)}
                onIncrement={() => setMealTarget(meal, "meals", preset.mealTargets[meal].meals + 1)}
              />
              <Stepper
                label="Unique recipes"
                value={preset.mealTargets[meal].recipes}
                onDecrement={() => setMealTarget(meal, "recipes", preset.mealTargets[meal].recipes - 1)}
                onIncrement={() => setMealTarget(meal, "recipes", preset.mealTargets[meal].recipes + 1)}
              />
            </View>
          </View>
        ))}
      </SectionCard>

      <SectionCard>
        <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
          <Metric label="Total Recipes" value={`${preset.targetRecipeCount}`} accent />
          <Metric label="People" value={`${preset.householdMembers.length}`} />
          <Metric label="Horizon" value={`${weeks} wk`} />
        </View>
      </SectionCard>

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          People & Energy Needs
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
          Estimated energy requirement is stored as a planning hint. Adjust it if a doctor, dietitian, or fitness plan gives you a better target.
        </Text>
        {preset.householdMembers.length === 0 ? (
          <View
            style={{
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              gap: theme.spacing.sm,
              padding: theme.spacing.md
            }}
          >
            <Text selectable style={{ color: theme.colors.text, fontSize: 17, fontWeight: "900" }}>
              Add Person
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
              Start by choosing the person type. Sex and appetite come next on the person card.
            </Text>
          </View>
        ) : null}
        {preset.householdMembers.map((member, index) => (
          <View
            key={member.id}
            style={{
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              gap: theme.spacing.sm,
              padding: theme.spacing.md
            }}
          >
            <View style={{ alignItems: "center", flexDirection: "row", justifyContent: "space-between" }}>
              <Text selectable style={{ color: theme.colors.text, fontSize: 18, fontWeight: "900" }}>
                {member.label || `Person ${index + 1}`}
              </Text>
              {preset.householdMembers.length > 1 ? (
                <Pressable onPress={() => removeHouseholdMember(member.id)}>
                  <Text selectable style={{ color: theme.colors.danger, fontSize: 13, fontWeight: "800" }}>
                    Remove
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <OptionRow
              options={[
                { label: "Adult", value: "adult" },
                { label: "Teen", value: "teen" },
                { label: "Child", value: "child" }
              ]}
              value={member.ageGroup}
              onChange={(ageGroup) => updateHouseholdMember(member.id, { ageGroup })}
            />
            <OptionRow
              options={[
                { label: "Female", value: "female" },
                { label: "Male", value: "male" },
                { label: "Not set", value: "unspecified" }
              ]}
              value={member.sex}
              onChange={(sex) => updateHouseholdMember(member.id, { sex })}
            />
            <Stepper
              label={`Appetite: ${appetiteNames[member.appetiteLevel]}`}
              value={member.appetiteLevel}
              onDecrement={() =>
                updateHouseholdMember(member.id, {
                  appetiteLevel: Math.max(1, member.appetiteLevel - 1) as 1 | 2 | 3 | 4 | 5
                })
              }
              onIncrement={() =>
                updateHouseholdMember(member.id, {
                  appetiteLevel: Math.min(5, member.appetiteLevel + 1) as 1 | 2 | 3 | 4 | 5
                })
              }
            />
            <Stepper
              label="Estimated energy requirement"
              value={member.targetDailyEnergyKcal}
              suffix="kcal"
              onDecrement={() =>
                updateHouseholdMember(member.id, {
                  targetDailyEnergyKcal: Math.max(900, member.targetDailyEnergyKcal - 100)
                })
              }
              onIncrement={() =>
                updateHouseholdMember(member.id, {
                  targetDailyEnergyKcal: Math.min(4200, member.targetDailyEnergyKcal + 100)
                })
              }
            />
          </View>
        ))}
        <View style={{ gap: theme.spacing.sm }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 17, fontWeight: "900" }}>
            Add Person
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
            {[
              { label: "Adult", value: "adult" },
              { label: "Teen", value: "teen" },
              { label: "Child", value: "child" }
            ].map((option) => (
              <Pressable
                key={option.value}
                onPress={() => addHouseholdMember(option.value as "adult" | "teen" | "child")}
                style={{
                  alignItems: "center",
                  backgroundColor: theme.colors.primary,
                  borderRadius: theme.radius.md,
                  flexGrow: 1,
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: 14
                }}
              >
                <Text selectable style={{ color: "white", fontSize: 15, fontWeight: "900" }}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </SectionCard>

      <PrimaryButton label="Next: Kitchen Baseline" onPress={() => router.push("/onboarding/baseline")} />

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
