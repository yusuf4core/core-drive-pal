import { t } from "./i18n.ts";
import type { Split } from "./training-plan";
import { seedDemoGroups, groupFromInviteToken, type Crew } from "./social";
import type { Dob } from "./data";
import type { GoalType } from "./goals";
import { programmeForGoal, type ProgrammeDay } from "./programmes";
import { sessionDisplayName } from "./simple";

export type AgeBand = "under16" | "16-17" | "18+";
export type TrainingTimeSlot = "morning" | "after-work" | "evening";

export type PendingOnboarding = {
  dob: Dob;
  goal: GoalType | null;
  split?: Split;
  trainingDays: number;
  timeSlot: TrainingTimeSlot;
  canCode: string | null;
  inviteCode: string | null;
  firstDrinkLogged: boolean;
  healthConsent: boolean;
  marketingConsent: boolean;
};

export type InviteSquadMember = {
  id: string;
  name: string;
  initials: string;
  streak: number;
  weeklyXp: number;
  activeToday: boolean;
};

export type InviteProfile = {
  code: string;
  inviterId: string;
  inviterName: string;
  inviterInitials: string;
  inviterStreak: number;
  squadId: string;
  squadName: string;
  sessionTime: string;
  members: InviteSquadMember[];
  memberCount?: number;
};

export const ONBOARDING_GOALS: ReadonlyArray<{ id: GoalType; label: string; desc: string }> = [
  { id: "build", get label() { return t("plan:onboarding.buildMuscle"); }, get desc() { return t("plan:onboarding.progressiveStrengthAndSteadySurplus"); } },
  { id: "perform", get label() { return t("plan:onboarding.getFitterForSport"); }, get desc() { return t("plan:onboarding.hybridConditioningPowerAndSession"); } },
  { id: "maintain", get label() { return t("plan:onboarding.moreEnergy"); }, get desc() { return t("plan:onboarding.balancedDailyFuelHydrationAnd"); } },
  { id: "lean", get label() { return t("plan:onboarding.recoverBetter"); }, get desc() { return t("plan:onboarding.smartTrainingLoadSleepHabits"); } },
];

export const TRAINING_TIME_SLOTS: ReadonlyArray<{ id: TrainingTimeSlot; label: string; time: string }> = [
  { id: "morning", get label() { return t("plan:onboarding.morning"); }, time: "07:30" },
  { id: "after-work", get label() { return t("plan:onboarding.afterSchoolOrWork"); }, time: "17:00" },
  { id: "evening", get label() { return t("plan:onboarding.evening"); }, time: "18:30" },
];

export const INVITE_PROFILES: Record<string, InviteProfile> = {
  sam: {
    code: "sam",
    inviterId: "fr-sam",
    inviterName: "Sam",
    inviterInitials: "S",
    inviterStreak: 12,
    squadId: "crew-leg-day-legends",
    get squadName() { return t("plan:onboarding.legDayLegends"); },
    sessionTime: "18:00",
    members: [
      { id: "fr-sam", get name() { return t("plan:onboarding.sam"); }, initials: "S", streak: 12, weeklyXp: 820, activeToday: true },
      { id: "fr-jas", get name() { return t("plan:onboarding.jas"); }, initials: "J", streak: 4, weeklyXp: 540, activeToday: true },
      { id: "fr-maya", get name() { return t("plan:onboarding.maya"); }, initials: "M", streak: 9, weeklyXp: 710, activeToday: true },
    ],
  },
  jake: {
    code: "jake",
    inviterId: "fr-jake",
    inviterName: "Jake",
    inviterInitials: "J",
    inviterStreak: 23,
    squadId: "crew-leg-day-legends",
    get squadName() { return t("plan:onboarding.legDayLegends"); },
    sessionTime: "18:00",
    members: [
      { id: "fr-jake", get name() { return t("plan:onboarding.jake"); }, initials: "J", streak: 23, weeklyXp: 940, activeToday: true },
      { id: "fr-callum", get name() { return t("plan:onboarding.callum"); }, initials: "C", streak: 18, weeklyXp: 790, activeToday: true },
      { id: "fr-priya", get name() { return t("plan:onboarding.priya"); }, initials: "P", streak: 14, weeklyXp: 680, activeToday: true },
    ],
  },
};

export function inviteByCode(code: string | null | undefined, groups: Crew[] = []): InviteProfile | null {
  if (!code) return null;
  const key = code.trim().toLowerCase();
  const group = groups.find((g) => g.inviteCode.toLowerCase() === key) ?? seedDemoGroups().find((g) => g.inviteCode.toLowerCase() === key || key === "jake" && g.id === "crew-leg-day-legends") ?? groupFromInviteToken(code);
  const base = INVITE_PROFILES[key];
  if (!group) return base ?? null;
  const owner = group.members.find((m) => m.id === group.ownerId);
  return { code: groupFromInviteToken(code) ? code : key, inviterId: base?.inviterId ?? owner?.id ?? "owner", inviterName: base?.inviterName ?? owner?.name ?? t("plan:onboarding.aFriend"), inviterInitials: base?.inviterInitials ?? owner?.initials ?? "G", inviterStreak: base?.inviterStreak ?? group.streakDays, squadId: group.id, squadName: group.name, memberCount: group.members.length, sessionTime: "18:00", members: group.members.filter((m) => m.id !== "self").map((m) => ({ ...m, streak: group.streakDays })) };
}

export function defaultPendingOnboarding(): PendingOnboarding {
  return {
    dob: { d: "", m: "", y: "" },
    goal: null,
    trainingDays: 4,
    timeSlot: "evening",
    canCode: null,
    inviteCode: null,
    firstDrinkLogged: false,
    healthConsent: false,
    marketingConsent: false,
  };
}

export const ONBOARDING_QUESTION_COUNT = 3;

export function formatQuestionProgress(index: number): string {
  const safe = Math.max(1, Math.min(ONBOARDING_QUESTION_COUNT, Math.round(index)));
  return t("plan:onboarding.ofQuickQuestions", { safe, ONBOARDING_QUESTION_COUNT });
}

export function ageBand(age: number): AgeBand {
  if (age < 16) return "under16";
  if (age < 18) return "16-17";
  return "18+";
}

export function ageBandDefaults(age: number): {
  band: AgeBand;
  socialLocked: boolean;
  socialEnabledByDefault: boolean;
  marketingEnabledByDefault: boolean;
  hideMarketingCheckbox: boolean;
  hideCaffeinatedOffers: boolean;
  canJoinSquad: boolean;
} {
  const band = ageBand(age);
  if (band === "under16") {
    return {
      band,
      socialLocked: true,
      socialEnabledByDefault: false,
      marketingEnabledByDefault: false,
      hideMarketingCheckbox: true,
      hideCaffeinatedOffers: true,
      canJoinSquad: false,
    };
  }
  if (band === "16-17") {
    return {
      band,
      socialLocked: false,
      socialEnabledByDefault: false,
      marketingEnabledByDefault: false,
      hideMarketingCheckbox: false,
      hideCaffeinatedOffers: true,
      canJoinSquad: true,
    };
  }
  return {
    band,
    socialLocked: false,
    socialEnabledByDefault: false,
    marketingEnabledByDefault: false,
    hideMarketingCheckbox: false,
    hideCaffeinatedOffers: false,
    canJoinSquad: true,
  };
}

export function timeForTrainingSlot(slot: TrainingTimeSlot): string {
  return TRAINING_TIME_SLOTS.find((s) => s.id === slot)?.time ?? "18:30";
}

export function onboardingGoalLabel(goal: GoalType): string {
  return ONBOARDING_GOALS.find((g) => g.id === goal)?.label ?? t("plan:onboarding.buildMuscle");
}

export function onboardingGoalPhrase(goal: GoalType | null | undefined): string {
  if (goal === "perform") return t("plan:onboarding.gettingFitterForSport");
  if (goal === "maintain") return t("plan:onboarding.moreEnergy2");
  if (goal === "lean") return t("plan:onboarding.betterRecovery");
  return t("plan:onboarding.buildingMuscle");
}

export function firstLogDrinksRemaining(waterMl: number, targetMl: number, glassMl = 250): number {
  const remaining = Math.max(0, targetMl - waterMl);
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / Math.max(1, glassMl));
}

const DAY_SETS: Record<number, string[]> = {
  2: ["Mon", "Thu"],
  3: ["Mon", "Wed", "Fri"],
  4: ["Mon", "Tue", "Thu", "Sat"],
  5: ["Mon", "Tue", "Thu", "Fri", "Sat"],
  6: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

export type PlannedWeekRow = {
  dayLabel: string;
  title: string;
  time: string;
  dayId: string;
};

export function buildOnboardingWeekPlan(
  goal: GoalType,
  daysPerWeek: number,
  timeSlot: TrainingTimeSlot,
): PlannedWeekRow[] {
  const prog = programmeForGoal(goal);
  const count = Math.max(2, Math.min(6, Math.round(daysPerWeek)));
  const labels = DAY_SETS[count] ?? DAY_SETS[4]!;
  const time = timeForTrainingSlot(timeSlot);
  return labels.map((dayLabel, idx) => {
    const source: ProgrammeDay = prog.days[idx % prog.days.length]!;
    return {
      dayLabel,
      title: sessionDisplayName(source.id, source.title, true),
      time,
      dayId: source.id,
    };
  });
}

export function formatStreakLabel(days: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(days) ? days : 0));
  return t("plan:onboarding.dayStreak", { safe });
}

export type GettingStartedItemId =
  | "first-drink"
  | "connect-health"
  | "reminders"
  | "find-friends"
  | "body-stats"
  | "ask-coach";

export type GettingStartedItem = {
  id: GettingStartedItemId;
  label: string;
  done: boolean;
  why: string;
  cta: string;
};

export function buildGettingStartedItems(args: {
  age: number;
  waterMlToday: number;
  hasConnectedApp: boolean;
  remindersEnabled: boolean;
  hasFriendsOrCrew: boolean;
  profilePersonalised: boolean;
  hasAskedCoach: boolean;
}): GettingStartedItem[] {
  const all: GettingStartedItem[] = [
    {
      id: "first-drink",
      label: t("plan:onboarding.logYourFirstDrink"),
      done: args.waterMlToday > 0,
      why: t("plan:onboarding.trackingWaterKeepsYourHydration"),
      cta: t("plan:onboarding.add250MlWater"),
    },
    {
      id: "connect-health",
      label: t("plan:onboarding.connectAppleHealthOrGarmin"),
      done: args.hasConnectedApp,
      why: t("plan:onboarding.syncSleepAndWorkoutsAutomatically"),
      cta: t("plan:onboarding.connectNow"),
    },
    {
      id: "reminders",
      label: t("plan:onboarding.turnOnSessionReminders"),
      done: args.remindersEnabled,
      why: t("plan:onboarding.getOneCalmNudgeBefore"),
      cta: t("plan:onboarding.turnOnReminders"),
    },
    {
      id: "find-friends",
      label: t("plan:onboarding.findFriends"),
      done: args.hasFriendsOrCrew,
      why: t("plan:onboarding.trainAlongsideFriendsShareStreaks"),
      cta: t("plan:onboarding.openSquad"),
    },
    {
      id: "body-stats",
      label: t("plan:onboarding.addYourHeightAndWeight"),
      done: args.profilePersonalised,
      why: t("plan:onboarding.personalisesYourDailyCaloriesProtein"),
      cta: t("plan:onboarding.addStats"),
    },
    {
      id: "ask-coach",
      label: t("plan:onboarding.askTheCoachAQuestion"),
      done: args.hasAskedCoach,
      why: t("plan:onboarding.getMealIdeasSessionTweaks"),
      cta: t("plan:onboarding.askCoach"),
    },
  ];
  return args.age < 16 ? all.filter((item) => item.id !== "find-friends") : all;
}