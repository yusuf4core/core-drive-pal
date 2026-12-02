import { describe, expect, test } from "bun:test";
import { EXERCISES } from "../src/lib/fc/exercises.ts";
import {
  formatPace,
  paceSecondsPerKm,
  pauseSessionTimer,
  resumeSessionTimer,
  showsRepsInput,
  showsWeightInput,
  startSessionTimer,
  timerElapsedSeconds,
  cardioPlanForDay,
  buildCardioSplits,
} from "../src/lib/fc/tracking.ts";
import { canUseMessaging, chatUnreadCount, filterBlockedChats, moderateChatMessage, seedDemoChats } from "../src/lib/fc/chat.ts";
import { dayById } from "../src/lib/fc/programmes.ts";
import { workoutComparison } from "../src/lib/fc/share.ts";

describe("Exercise tracking types", () => {
  test("no cardio exercise asks for reps or kilograms", () => {
    const cardio = EXERCISES.filter((exercise) => exercise.type === "cardio");
    expect(cardio.length).toBeGreaterThan(10);
    for (const exercise of cardio) {
      expect(["time", "cardio", "intervals"]).toContain(exercise.trackingType);
      expect(showsRepsInput(exercise.trackingType)).toBe(false);
      expect(showsWeightInput(exercise.trackingType)).toBe(false);
    }
  });

  test("bodyweight strength keeps reps but removes kilograms", () => {
    const pushup = EXERCISES.find((exercise) => exercise.id === "push-up");
    expect(pushup?.trackingType).toBe("bodyweight");
    expect(showsRepsInput(pushup.trackingType)).toBe(true);
    expect(showsWeightInput(pushup.trackingType)).toBe(false);
  });

  test("planned threshold intervals carry work, rest, rounds and target", () => {
    const day = dayById("ph-run-1")?.day;
    const plan = cardioPlanForDay(day);
    expect(plan.trackingType).toBe("intervals");
    expect(plan.rounds).toBe(4);
    expect(plan.workSec).toBe(240);
    expect(plan.restSec).toBe(90);
    expect(plan.targetDistanceKm).toBe(8);
  });
});

describe("Cardio pace and timestamp timer", () => {
  test("calculates pace and splits from elapsed time and distance", () => {
    expect(paceSecondsPerKm(2400, 8)).toBe(300);
    expect(formatPace(300)).toBe("5:00 /km");
    expect(paceSecondsPerKm(0, 0)).toBe(0);
    const splits = buildCardioSplits(8, 2400);
    expect(splits.length).toBe(8);
    expect(splits[0].km).toBe(1);
  });

  test("pause excludes paused time and resume continues from the same elapsed value", () => {
    const t0 = 1_800_000_000_000;
    const running = startSessionTimer(t0);
    expect(timerElapsedSeconds(running, t0 + 10_000)).toBe(10);
    const paused = pauseSessionTimer(running, t0 + 10_000);
    expect(timerElapsedSeconds(paused, t0 + 70_000)).toBe(10);
    const resumed = resumeSessionTimer(paused, t0 + 70_000);
    expect(timerElapsedSeconds(resumed, t0 + 75_000)).toBe(15);
  });
});

describe("Chat language and age safety", () => {
  test("masks mild swearing but allows friendly training chat", () => {
    expect(moderateChatMessage("That set was bloody hard", 20)).toEqual({ ok: true, text: "That set was b***** hard", masked: true });
    expect(moderateChatMessage("Train at 18:00 tomorrow?", 20)).toEqual({ ok: true, text: "Train at 18:00 tomorrow?", masked: false });
  });

  test("blocks threatening and bullying messages with a calm note", () => {
    expect(moderateChatMessage("I will hurt you", 20)).toEqual({ ok: false, reason: "That message wasn't sent. Keep it friendly." });
    expect(moderateChatMessage("You are worthless", 20).ok).toBe(false);
  });

  test("under 18s cannot share contact details, handles or links", () => {
    expect(moderateChatMessage("Call 07700 900123", 17).ok).toBe(false);
    expect(moderateChatMessage("Email me at sam@example.com", 17).ok).toBe(false);
    expect(moderateChatMessage("Find me @sam_demo", 17).ok).toBe(false);
    expect(moderateChatMessage("https://example.com", 17).ok).toBe(false);
    expect(moderateChatMessage("Call 07700 900123", 18).ok).toBe(true);
  });

  test("under 16 is locked and messaging can be switched off", () => {
    expect(canUseMessaging(15, true)).toBe(false);
    expect(canUseMessaging(16, true)).toBe(true);
    expect(canUseMessaging(30, false)).toBe(false);
  });

  test("blocking hides direct chats and the sender's group messages", () => {
    const filtered = filterBlockedChats(seedDemoChats(), ["fr-sam"]);
    expect(filtered.some((thread) => thread.id === "chat-sam")).toBe(false);
    const group = filtered.find((thread) => thread.id === "chat-leg-day");
    expect(group.messages.some((message) => message.senderId === "fr-sam")).toBe(false);
  });

  test("seeded chats have an unread count and realistic squad messages", () => {
    const threads = seedDemoChats(new Date("2026-12-02T08:00:00Z").getTime());
    expect(threads.map((thread) => thread.title)).toContain("Leg Day Legends");
    expect(chatUnreadCount(threads.find((thread) => thread.id === "chat-sam"))).toBe(1);
  });
});

describe("Workout share copy", () => {
  test("uses distance and football pitches for cardio", () => {
    expect(workoutComparison({ volumeKg: 0, cardio: { distanceKm: 8 } })).toBe("You went 8 km. That's 80 football pitches.");
  });
  test("uses the double-decker comparison at the example volume", () => {
    expect(workoutComparison({ volumeKg: 13264 })).toBe("You lifted 13,264 kg. That's like lifting a double-decker bus.");
  });
});
