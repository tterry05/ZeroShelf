import { router, Stack } from "expo-router";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Metric, OnboardingProgress, PrimaryButton, SectionCard, SecondaryButton } from "@/components/ui";
import { type HouseholdMember, createHouseholdMember, estimateHouseholdCalories, formatHouseholdMemberLabel } from "@/lib/household-estimates";
import { theme } from "@/lib/theme";
import { useAppState } from "@/state/app-state";

const mealLabels = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner"
} as const;

const appetiteNames: Record<HouseholdMember["appetiteLevel"], string> = {
  1: "Light",
  2: "Small",
  3: "Balanced",
  4: "Hungry",
  5: "Very hungry"
};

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

function ValueStepper({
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
          backgroundColor: theme.colors.surface,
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

function CountChipRow({
  label,
  helper,
  max,
  min = 1,
  onChange,
  value
}: {
  helper?: string;
  label: string;
  max: number;
  min?: number;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
        {label}
      </Text>
      {helper ? (
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 18 }}>
          {helper}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
        {Array.from({ length: Math.max(1, max - min + 1) }, (_, index) => min + index).map((option) => {
          const active = option === value;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              style={{
                backgroundColor: active ? theme.colors.primarySoft : theme.colors.surface,
                borderColor: active ? theme.colors.primary : theme.colors.border,
                borderRadius: 999,
                borderWidth: 1,
                minWidth: 52,
                paddingHorizontal: 14,
                paddingVertical: 10
              }}
            >
              <Text selectable style={{ color: active ? theme.colors.primary : theme.colors.text, fontSize: 15, fontWeight: "800" }}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function MealTargetCard({
  mealKey,
  target,
  onChange
}: {
  mealKey: keyof typeof mealLabels;
  target: { meals: number; recipes: number };
  onChange: (field: "meals" | "recipes", value: number) => void;
}) {
  const recipeMax = Math.max(0, target.meals);

  return (
    <SectionCard>
      <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900" }}>
        {mealLabels[mealKey]}
      </Text>
      <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
        Pick the repeat rhythm for this meal. More meals means more times the recipe gets reused across the plan.
      </Text>

      <CountChipRow
        label="Meals to cover"
        helper="Set this to 0 if you do not want this meal in the plan."
        min={0}
        max={10}
        value={target.meals}
        onChange={(value) => onChange("meals", value)}
      />

      <CountChipRow
        label="Distinct recipes"
        helper={target.meals === 0 ? "No recipes are needed when this meal is turned off." : "How many unique recipes should carry those meals."}
        min={target.meals === 0 ? 0 : 1}
        max={recipeMax}
        value={Math.min(target.recipes, recipeMax)}
        onChange={(value) => onChange("recipes", value)}
      />

      <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 18 }}>
        ZeroShelf will aim for about {target.meals} {mealLabels[mealKey].toLowerCase()}s from {target.recipes} recipe
        {target.recipes === 1 ? "" : "s"}.
      </Text>
    </SectionCard>
  );
}

function MemberCard({
  index,
  member,
  onDuplicate,
  onRemove,
  onUpdate
}: {
  index: number;
  member: HouseholdMember;
  onDuplicate: () => void;
  onRemove: () => void;
  onUpdate: (patch: Partial<HouseholdMember>) => void;
}) {
  const estimatedCalories = estimateHouseholdCalories({
    ageGroup: member.ageGroup,
    sex: member.sex,
    appetiteLevel: member.appetiteLevel
  });

  return (
    <SectionCard>
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: theme.spacing.sm }}>
        <View style={{ gap: 6, flex: 1 }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900" }}>
            {member.label || formatHouseholdMemberLabel({ ageGroup: member.ageGroup }, index + 1)}
          </Text>
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 18 }}>
            Auto-calculated from sex, age, and appetite. You can still fine-tune calories if needed.
          </Text>
        </View>
        <SecondaryButton label="Duplicate" onPress={onDuplicate} />
      </View>

      <View style={{ gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.sm }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
            Sex
          </Text>
          <OptionRow
            options={[
              { label: "Male", value: "male" },
              { label: "Female", value: "female" },
              { label: "Prefer not to say", value: "unspecified" }
            ]}
            value={member.sex}
            onChange={(sex) => onUpdate({ sex })}
          />
        </View>

        <View style={{ gap: theme.spacing.sm }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
            Age band
          </Text>
          <OptionRow
            options={[
              { label: "Adult", value: "adult" },
              { label: "Teen", value: "teen" },
              { label: "Child", value: "child" }
            ]}
            value={member.ageGroup}
            onChange={(ageGroup) => onUpdate({ ageGroup })}
          />
        </View>

        <ValueStepper
          label="Appetite"
          value={member.appetiteLevel}
          onDecrement={() => onUpdate({ appetiteLevel: Math.max(1, member.appetiteLevel - 1) as HouseholdMember["appetiteLevel"] })}
          onIncrement={() => onUpdate({ appetiteLevel: Math.min(5, member.appetiteLevel + 1) as HouseholdMember["appetiteLevel"] })}
          suffix={appetiteNames[member.appetiteLevel]}
        />

        <View style={{ gap: theme.spacing.sm }}>
          <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
            Estimated calories
          </Text>
          <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap", alignItems: "center" }}>
            <Metric label="Suggested" value={`${estimatedCalories}`} accent />
            <ValueStepper
              label="Custom"
              value={member.targetDailyEnergyKcal}
              onDecrement={() => onUpdate({ targetDailyEnergyKcal: Math.max(900, member.targetDailyEnergyKcal - 100) })}
              onIncrement={() => onUpdate({ targetDailyEnergyKcal: Math.min(4200, member.targetDailyEnergyKcal + 100) })}
              suffix="kcal"
            />
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
          <Pressable
            onPress={onRemove}
            style={{
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              paddingHorizontal: 14,
              paddingVertical: 10
            }}
          >
            <Text selectable style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
              Remove
            </Text>
          </Pressable>
        </View>
      </View>
    </SectionCard>
  );
}

export default function HouseholdRoute() {
  const { addHouseholdMember, error, preset, removeHouseholdMember, setHorizonWeeks, setMealTarget, updateHouseholdMember, duplicateHouseholdMember } =
    useAppState();
  const [pendingMember, setPendingMember] = React.useState<HouseholdMember | null>(null);
  const weeks = Math.round(preset.horizonDays / 7);
  const totalMeals = React.useMemo(
    () => Object.values(preset.mealTargets).reduce((total, target) => total + target.meals, 0),
    [preset.mealTargets]
  );

  const beginAddPerson = React.useCallback(() => {
    setPendingMember(createHouseholdMember({}, preset.householdMembers.length + 1));
  }, [preset.householdMembers.length]);

  const updatePendingMember = React.useCallback((patch: Partial<HouseholdMember>) => {
    setPendingMember((current) => {
      if (!current) {
        return current;
      }

      const nextMember = {
        ...current,
        ...patch
      };

      if (patch.targetDailyEnergyKcal == null && (patch.ageGroup != null || patch.sex != null || patch.appetiteLevel != null)) {
        nextMember.targetDailyEnergyKcal = estimateHouseholdCalories({
          ageGroup: nextMember.ageGroup,
          sex: nextMember.sex,
          appetiteLevel: nextMember.appetiteLevel
        });
      }

      return nextMember;
    });
  }, []);

  const commitPendingMember = React.useCallback(() => {
    if (!pendingMember) {
      return;
    }

    addHouseholdMember(pendingMember);
    setPendingMember(null);
  }, [addHouseholdMember, pendingMember]);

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
      <OnboardingProgress
        currentStep={2}
        label="Plan Size"
        totalSteps={5}
        title="Set the plan shape"
        body="Choose the meal horizon, add each person in order, and let ZeroShelf estimate calories before you fine-tune anything."
      />

      <SectionCard>
        <Text selectable style={{ color: theme.colors.text, fontSize: 22, fontWeight: "800" }}>
          Planning horizon
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
          Keep the week count short enough to stay useful, long enough to see real ingredient reuse.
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
          Meal cadence
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
          Adjust how many breakfasts, lunches, and dinners the system should build around your household.
        </Text>
        <View style={{ gap: theme.spacing.md }}>
          {(Object.keys(mealLabels) as Array<keyof typeof mealLabels>).map((meal) => (
            <MealTargetCard
              key={meal}
              mealKey={meal}
              target={preset.mealTargets[meal]}
              onChange={(field, value) => setMealTarget(meal, field, value)}
            />
          ))}
        </View>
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
          People & calories
        </Text>
        <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
          Add one person at a time. Choose sex first, then age band, then appetite. ZeroShelf will estimate the calories and let you fine-tune them.
        </Text>
        {!pendingMember ? (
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
              Add person
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
              We will start with a clean profile card, then let you fill in the details in the right order.
            </Text>
            <PrimaryButton label="Add Person" onPress={beginAddPerson} />
          </View>
        ) : (
          <SectionCard>
            <Text selectable style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900" }}>
              {pendingMember.label}
            </Text>
            <Text selectable style={{ color: theme.colors.textMuted, fontSize: 13, lineHeight: 18 }}>
              Start with sex, then age band, then appetite.
            </Text>

            <View style={{ gap: theme.spacing.md }}>
              <View style={{ gap: theme.spacing.sm }}>
                <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
                  Sex
                </Text>
                <OptionRow
                  options={[
                    { label: "Male", value: "male" },
                    { label: "Female", value: "female" },
                    { label: "Prefer not to say", value: "unspecified" }
                  ]}
                  value={pendingMember.sex}
                  onChange={(sex) => updatePendingMember({ sex })}
                />
              </View>

              <View style={{ gap: theme.spacing.sm }}>
                <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
                  Age band
                </Text>
                <OptionRow
                  options={[
                    { label: "Adult", value: "adult" },
                    { label: "Teen", value: "teen" },
                    { label: "Child", value: "child" }
                  ]}
                  value={pendingMember.ageGroup}
                  onChange={(ageGroup) => updatePendingMember({ ageGroup })}
                />
              </View>

              <ValueStepper
                label="Appetite"
                value={pendingMember.appetiteLevel}
                onDecrement={() =>
                  updatePendingMember({ appetiteLevel: Math.max(1, pendingMember.appetiteLevel - 1) as HouseholdMember["appetiteLevel"] })
                }
                onIncrement={() =>
                  updatePendingMember({ appetiteLevel: Math.min(5, pendingMember.appetiteLevel + 1) as HouseholdMember["appetiteLevel"] })
                }
                suffix={appetiteNames[pendingMember.appetiteLevel]}
              />

              <View style={{ gap: theme.spacing.sm }}>
                <Text selectable style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
                  Estimated calories
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: theme.spacing.sm }}>
                  <Metric label="Suggested" value={`${estimateHouseholdCalories(pendingMember)}`} accent />
                  <ValueStepper
                    label="Custom"
                    value={pendingMember.targetDailyEnergyKcal}
                    onDecrement={() => updatePendingMember({ targetDailyEnergyKcal: Math.max(900, pendingMember.targetDailyEnergyKcal - 100) })}
                    onIncrement={() => updatePendingMember({ targetDailyEnergyKcal: Math.min(4200, pendingMember.targetDailyEnergyKcal + 100) })}
                    suffix="kcal"
                  />
                </View>
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" }}>
              <PrimaryButton label="Save Person" onPress={commitPendingMember} />
              <SecondaryButton label="Cancel" onPress={() => setPendingMember(null)} />
            </View>
          </SectionCard>
        )}

        {preset.householdMembers.length > 0 ? (
          <View style={{ gap: theme.spacing.md }}>
            {preset.householdMembers.map((member, index) => (
              <MemberCard
                key={member.id}
                index={index}
                member={member}
                onDuplicate={() => duplicateHouseholdMember(member.id)}
                onRemove={() => removeHouseholdMember(member.id)}
                onUpdate={(patch) => updateHouseholdMember(member.id, patch)}
              />
            ))}
          </View>
        ) : (
          <Text selectable style={{ color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }}>
            You need at least one person before ZeroShelf can finish the preset.
          </Text>
        )}
      </SectionCard>

      <PrimaryButton
        label="Next: Kitchen Baseline"
        onPress={() => router.push("/onboarding/baseline")}
        disabled={preset.householdMembers.length === 0 || totalMeals === 0}
      />
      {totalMeals === 0 ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          Pick at least one meal across breakfast, lunch, or dinner before continuing.
        </Text>
      ) : null}

      {error ? (
        <Text selectable style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 20 }}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
