import { describe, expect, it } from "bun:test";
import { buildCores, clampCorePct } from "../src/lib/fc/cores.ts";
import { todayKey } from "../src/lib/fc/data.ts";
import {
  ageBandDefaults,
  buildGettingStartedItems,
  formatStreakLabel,
} from "../src/lib/fc/onboarding.ts";
import { useDemo } from "../src/lib/fc/store.ts";

describe("Onboarding, 4 Cores rings, streaks and friend invites", () => {
  it("applies age banding defaults for under 16, 16 to 17, and 18+", () => {
    const u16 = ageBandDefaults(15);
    expect(u16.band).toBe("under16");
    expect(u16.socialLocked).toBe(true);
    expect(u16.hideMarketingCheckbox).toBe(true);
    expect(u16.hideCaffeinatedOffers).toBe(true);
    expect(u16.canJoinSquad).toBe(false);

    const teen = ageBandDefaults(17);
    expect(teen.band).toBe("16-17");
    expect(teen.socialLocked).toBe(false);
    expect(teen.socialEnabledByDefault).toBe(false);
    expect(teen.marketingEnabledByDefault).toBe(false);
    expect(teen.hideCaffeinatedOffers).toBe(true);
    expect(teen.canJoinSquad).toBe(true);

    const adult = ageBandDefaults(24);
    expect(adult.band).toBe("18+");
    expect(adult.socialLocked).toBe(false);
    expect(adult.socialEnabledByDefault).toBe(false);
    expect(adult.hideCaffeinatedOffers).toBe(false);
    expect(adult.canJoinSquad).toBe(true);
  });

  it("keeps onboarding answers pending until required health consent is ticked", () => {
    useDemo.getState().deleteAllData();
    useDemo.getState().updatePendingOnboarding({
      dob: { d: "10", m: "05", y: "2002" },
      goal: "perform",
      trainingDays: 5,
      canCode: "4C-TEST",
      healthConsent: false,
    });

    const blocked = useDemo.getState().commitOnboarding({ provider: "apple" });
    expect(blocked.ok).toBe(false);
    expect(useDemo.getState().onboarded).toBe(false);
    expect(useDemo.getState().profile.goal).not.toBe("perform");

    useDemo.getState().updatePendingOnboarding({ healthConsent: true });
    const ok = useDemo.getState().commitOnboarding({ provider: "apple" });
    expect(ok.ok).toBe(true);
    expect(useDemo.getState().onboarded).toBe(true);
    expect(useDemo.getState().profile.goal).toBe("perform");
    expect(useDemo.getState().profile.trainingDays).toBe(5);
    expect(useDemo.getState().points).toBe(10);
  });

  it("logs 250 ml of water on first log and starts the streak at 1", () => {
    useDemo.getState().deleteAllData();
    const today = todayKey();
    expect(useDemo.getState().waterMl[today] ?? 0).toBe(0);
    expect(useDemo.getState().streakDays).toBe(0);

    useDemo.getState().recordOnboardingFirstDrink();
    expect(useDemo.getState().waterMl[today]).toBe(250);
    expect(useDemo.getState().streakDays).toBe(1);
    expect(useDemo.getState().streakLastSecuredDate).toBe(today);
    expect(useDemo.getState().pendingOnboarding.firstDrinkLogged).toBe(true);
  });

  it("clamps ring percentages between 0 and 100", () => {
    expect(clampCorePct(-20)).toBe(0);
    expect(clampCorePct(0)).toBe(0);
    expect(clampCorePct(42.6)).toBe(43);
    expect(clampCorePct(145)).toBe(100);
    expect(clampCorePct(Number.NaN)).toBe(0);

    const cores = buildCores({
      kcal: 4500,
      kcalTarget: 3000,
      protein: 220,
      proteinTarget: 180,
      waterMl: 5000,
      waterTargetMl: 3000,
      canCount: 0,
      trainingDay: true,
      workoutLoggedToday: true,
      restDayLogged: false,
      sessionTime: "18:00",
      sleepHours: 9,
      readinessScore: 95,
    });
    for (const c of cores) {
      expect(c.value).toBeGreaterThanOrEqual(0);
      expect(c.value).toBeLessThanOrEqual(100);
      expect(c.closed).toBe(true);
    }
  });

  it("blocks squad invite joins under 16 and allows them at 16+", () => {
    useDemo.getState().deleteAllData();
    useDemo.getState().updatePendingOnboarding({
      dob: { d: "01", m: "01", y: "2012" },
      healthConsent: true,
    });
    useDemo.getState().commitOnboarding({ provider: "email" });
    const beforeFriends = useDemo.getState().social.friends.length;
    const denied = useDemo.getState().joinInvitedSquad("sam");
    expect(denied.ok).toBe(false);
    expect(useDemo.getState().social.friends.length).toBe(beforeFriends);

    // Under 16 also hides "Find friends" from Getting started
    const gsUnder16 = buildGettingStartedItems({
      age: 14,
      waterMlToday: 250,
      hasConnectedApp: false,
      remindersEnabled: false,
      hasFriendsOrCrew: false,
      profilePersonalised: false,
      hasAskedCoach: false,
    });
    expect(gsUnder16.some((i) => i.id === "find-friends")).toBe(false);

    // Adult can join Sam's squad
    useDemo.getState().deleteAllData();
    useDemo.getState().updatePendingOnboarding({
      dob: { d: "01", m: "01", y: "2000" },
      healthConsent: true,
    });
    useDemo.getState().commitOnboarding({ provider: "apple" });
    const joined = useDemo.getState().joinInvitedSquad("sam");
    expect(joined.ok).toBe(true);
    expect(joined.squadName).toBe("Leg Day Legends");
    expect(useDemo.getState().social.friends.some((f) => f.id === "fr-sam")).toBe(true);
  });

  it("formats streak labels consistently as '<n>-day streak'", () => {
    expect(formatStreakLabel(12)).toBe("12-day streak");
    expect(formatStreakLabel(1)).toBe("1-day streak");
    expect(formatStreakLabel(0)).toBe("0-day streak");
  });
});