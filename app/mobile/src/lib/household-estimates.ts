import type { PlannerPresetState } from "@/lib/api";

export type HouseholdMember = PlannerPresetState["householdMembers"][number];

const AGE_FACTORS: Record<HouseholdMember["ageGroup"], number> = {
  adult: 1,
  teen: 1.12,
  child: 0.78
};

const SEX_FACTORS: Record<HouseholdMember["sex"], number> = {
  female: 0.96,
  male: 1.04,
  unspecified: 1
};

const APPETITE_BONUS: Record<HouseholdMember["appetiteLevel"], number> = {
  1: -350,
  2: -180,
  3: 0,
  4: 170,
  5: 340
};

function clampCalories(value: number) {
  return Math.max(900, Math.min(4200, Math.round(value)));
}

export function estimateHouseholdCalories(member: Pick<HouseholdMember, "ageGroup" | "sex" | "appetiteLevel">) {
  const base = 2100;
  const rawCalories = base * AGE_FACTORS[member.ageGroup] * SEX_FACTORS[member.sex] + APPETITE_BONUS[member.appetiteLevel];
  return clampCalories(rawCalories);
}

export function formatHouseholdMemberLabel(member: Pick<HouseholdMember, "ageGroup">, index: number) {
  const prefix = member.ageGroup.charAt(0).toUpperCase() + member.ageGroup.slice(1);
  return `${prefix} ${index}`;
}

export function createHouseholdMember(
  member: Partial<HouseholdMember> = {},
  index = 1
): HouseholdMember {
  const ageGroup = member.ageGroup ?? "adult";
  const sex = member.sex ?? "unspecified";
  const appetiteLevel = member.appetiteLevel ?? 3;
  return {
    id: member.id ?? `member-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    label: member.label ?? formatHouseholdMemberLabel({ ageGroup }, index),
    ageGroup,
    sex,
    appetiteLevel,
    targetDailyEnergyKcal: member.targetDailyEnergyKcal ?? estimateHouseholdCalories({ ageGroup, sex, appetiteLevel })
  };
}

