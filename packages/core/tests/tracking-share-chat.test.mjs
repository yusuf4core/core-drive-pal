import { describe, expect, test } from "bun:test";
import { EXERCISES } from "../src/exercises.ts";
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
} from "../src/tracking.ts";
import { canUseMessaging, chatUnreadCount, filterBlockedChats, moderateChatMessage, seedDemoChats } from "../src/chat.ts";
import { dayById } from "../src/programmes.ts";
import { countNoun, describeComparison, workoutComparison } from "../src/share.ts";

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
    expect(moderateChatMessage("I will hurt you", 20)).toEqual({ ok: false, reason: "That message wasn’t sent. Keep it friendly." });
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
    expect(workoutComparison({ volumeKg: 0, cardio: { distanceKm: 8 } })).toBe("You went 8 km. That’s 80 football pitches.");
  });
  test("uses the double-decker comparison at the example volume", () => {
    expect(workoutComparison({ volumeKg: 13264 })).toBe("You lifted 13,264 kg. That’s like lifting a double-decker bus.");
  });
});

describe("share card comparison", () => {
  test("picks the largest object with at least 1 whole unit", () => {
    expect(workoutComparison({ volumeKg: 150 })).toBe("You lifted 150 kg. That’s like lifting part of a motorbike.");
    expect(workoutComparison({ volumeKg: 400 })).toBe("You lifted 400 kg. That’s like lifting 2 motorbikes.");
    expect(workoutComparison({ volumeKg: 2500 })).toBe("You lifted 2,500 kg. That’s like lifting 2 small cars.");
    expect(workoutComparison({ volumeKg: 6000 })).toBe("You lifted 6,000 kg. That’s like lifting an African elephant.");
    expect(workoutComparison({ volumeKg: 9000 })).toBe("You lifted 9,000 kg. That’s like lifting an African elephant.");
    expect(workoutComparison({ volumeKg: 13000 })).toBe("You lifted 13,000 kg. That’s like lifting a double-decker bus.");
    expect(workoutComparison({ volumeKg: 40000 })).toBe("You lifted 40,000 kg. That’s like lifting 3 double-decker buses.");
  });

  test("rounds down, so a count never claims more than was lifted", () => {
    expect(describeComparison({ volumeKg: 449 })).toEqual({ object: "motorbike", count: 2, text: "You lifted 449 kg. That’s like lifting 2 motorbikes." });
    expect(describeComparison({ volumeKg: 450 }).object).toBe("grand-piano");
    expect(workoutComparison({ volumeKg: 12499 })).toBe("You lifted 12,499 kg. That’s like lifting 2 African elephants.");
  });

  test("falls back to the smallest object below one of it", () => {
    expect(describeComparison({ volumeKg: 150 })).toEqual({ object: "motorbike", count: 0, text: "You lifted 150 kg. That’s like lifting part of a motorbike." });
    expect(describeComparison({ volumeKg: 0 }).object).toBe("motorbike");
  });

  test("uses whole numbers with correct singular and plural forms", () => {
    expect(workoutComparison({ volumeKg: 200 })).toBe("You lifted 200 kg. That’s like lifting a motorbike.");
    expect(workoutComparison({ volumeKg: 1400 })).toBe("You lifted 1,400 kg. That’s like lifting a small car.");
    expect(workoutComparison({ volumeKg: 12000 })).toBe("You lifted 12,000 kg. That’s like lifting 2 African elephants.");
    expect(workoutComparison({ volumeKg: 3000 })).toBe("You lifted 3,000 kg. That’s like lifting 2 small cars.");
    expect(workoutComparison({ volumeKg: 30000 })).toBe("You lifted 30,000 kg. That’s like lifting 2 double-decker buses.");
    expect(workoutComparison({ volumeKg: 0, cardio: { distanceKm: 0.1 } })).toBe("You went 0.1 km. That’s a football pitch.");
    expect(workoutComparison({ volumeKg: 0, cardio: { distanceKm: 0.02 } })).toBe("You went 0.02 km. That’s under a football pitch.");
    expect(countNoun(1, "African elephant", "African elephants")).toBe("an African elephant");
    expect(countNoun(1, "small car", "small cars")).toBe("a small car");
    expect(countNoun(2, "African elephant", "African elephants")).toBe("2 African elephants");
  });

  test("the text always names the object the card illustrates, and only that object", () => {
    const words = { "football-pitch": "football pitch", motorbike: "motorbike", "grand-piano": "grand piano", "small-car": "small car", "adult-elephant": "African elephant", "double-decker-bus": "double-decker bus" };
    const cases = [
      ...Array.from({ length: 240 }, (_, i) => ({ volumeKg: i * 250 })),
      ...[0.02, 0.1, 0.15, 1, 8, 21.1].map((distanceKm) => ({ volumeKg: 0, cardio: { distanceKm } })),
    ];
    for (const workout of cases) {
      const c = describeComparison(workout);
      expect(c.text).toBe(workoutComparison(workout));
      expect(Number.isInteger(c.count)).toBe(true);
      for (const [object, word] of Object.entries(words)) expect(c.text.includes(word)).toBe(object === c.object);
    }
  });
});
