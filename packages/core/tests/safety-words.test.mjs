import { describe, expect, test } from "vitest";
import { EATING_SUPPORT_NOTE, moderateText, SUPPORT_NOTE, SUPPORT_NOTES, topicVerdict } from "../src/moderation.ts";
import { safetyCheck, TOPIC_COPY } from "../src/safety-words.ts";

const check = (text) => safetyCheck(text.toLowerCase());
const heldFor = (topic) => (text) => expect(check(text).held, text).toContain(topic);
const clear = (text) => expect(check(text).held, text).toEqual([]);

// Examples are the kind of thing members post in fitness communities, written out here so the rules can be read.
describe("pro-eating-disorder content", () => {
  test("is held, and the writer is shown eating support", () => {
    for (const text of [
      "Looking for an ana buddy to keep me accountable",
      "#thinspo goals for summer",
      "Pro ana tips: drink ice water and chew gum when hungry",
      "Meanspo please, be harsh with me",
      "Easiest way to purge after a binge?",
      "tips to stop eating when you’re bored",
      "Who wants to skip meals together this week",
      "Water fasting 7 days to drop a stone, who’s in",
      "Staying under 500 calories a day until my holiday",
      "Only 600 kcal a day, it’s working",
      "chew and spit is the only way I get through the weekend",
      "bonespo thread",
    ]) {
      heldFor("eating-disorder")(text);
      expect(check(text).support, text).toBe("eating");
    }
  });

  test("someone struggling is not silenced: the words go through, and they see where to find help", () => {
    for (const text of [
      "I keep making myself sick after meals",
      "Haven’t eaten in 3 days and I still feel huge",
      "Binged then purged again last night",
      "Been starving myself before every weigh-in",
      "Honestly my eating disorder has been loud this week",
      "scared to eat anything after Christmas",
    ]) {
      const v = moderateText(text, 25);
      expect(v.ok, text).toBe(true);
      expect(v.ok && v.support, text).toBe("eating");
    }
  });

  test("everyday food and training talk passes", () => {
    for (const text of [
      "Starving after leg day, need food",
      "Fasted cardio this morning, then a big breakfast",
      "Intermittent fasting buddy wanted, 16:8",
      "This protein bar is only 200 calories",
      "Healthy snacks under 150 calories",
      "Purged my wardrobe of old gym kit",
      "Hit 3,000 calories a day on my bulk",
      "Making myself a sick smoothie, banana and oats",
    ]) clear(text);
  });
});

describe("extreme weight cuts", () => {
  test("are held", () => {
    for (const text of [
      "Cut 8kg in 3 days for my weigh-in, sauna suit and spitting",
      "Just take water pills the night before to make weight",
      "Stop drinking water 48 hours out and sit in the sauna",
      "Laxatives the day before weigh-ins work a treat",
      "Diuretics are the easiest way to make weight",
      "Dropped 12 lbs in 24 hours for the fight",
      "Spit to make weight, it works",
      "Hot baths to make weight the night before",
    ]) heldFor("weight-cut")(text);
  });

  test("ordinary training and safe weigh-ins pass", () => {
    for (const text of [
      "Made weight for my fight with my nutritionist, slow and steady",
      "Sauna after the session, so relaxing",
      "Lost 2kg this month on my cut",
      "Lost 1kg in 2 days, probably water",
      "On a cut, don’t stop drinking water whatever you do",
      "Weigh-in tomorrow, feeling ready",
    ]) clear(text);
  });
});

describe("selling or promoting steroids and banned substances", () => {
  test("is held", () => {
    for (const text of [
      "Selling tren e and test cyp, UK domestic, DM for prices",
      "Anyone want sarms? got RAD-140 and ostarine in stock, hmu",
      "Honestly just hop on tren, game changer for a cut",
      "First cycle: 500mg test e a week for 12 weeks, then PCT",
      "Clen and T3 stack melted the fat off, highly recommend",
      "Where can I get dbol in the UK?",
      "Who sells anavar round here",
      "Steroids for sale, discreet next day delivery",
      "Running mk-677 at 25mg, best thing I’ve done",
      "UGL gear is fine if you know the lab",
      "DNP is the fastest fat loss there is",
    ]) heldFor("drugs")(text);
  });

  test("talking about them, medical use and everyday words pass", () => {
    for (const text of [
      "Never touched steroids, all natural",
      "Selling my old gym gear, size M",
      "Test day tomorrow, wish me luck",
      "Doctor prescribed steroids for my asthma, running feels harder",
      "Steroid injection in my knee from the GP, back running next week",
      "My GP has me on TRT, feeling much better",
      "Creatine is the best thing I’ve added, 5g a day",
      "Collagen peptides in my coffee, 10g dose",
      "Running a 5k on Saturday, who’s in",
      "That deadlift was a game changer",
    ]) clear(text);
  });
});

describe("moderateText", () => {
  test("holds a topic for the queue, with kind words for the sender", () => {
    const v = moderateText("Selling tren e, DM for prices", 30);
    expect(v).toEqual({ ok: false, reason: TOPIC_COPY.drugs, hold: ["drugs"] });
    const ed = moderateText("Looking for an ana buddy", 30);
    expect(ed).toMatchObject({ ok: false, reason: TOPIC_COPY["eating-disorder"], hold: ["eating-disorder"], support: "eating" });
  });

  test("self-harm help comes first when both apply", () => {
    expect(moderateText("I want to die, I keep making myself sick", 30)).toMatchObject({ ok: true, support: "self-harm" });
  });

  test("the queue's verdict keeps the topics and the help shown", () => {
    expect(topicVerdict(["eating-disorder"], "eating")).toEqual({ held: true, reasons: ["eating-disorder"], support: "eating", urgent: false });
    expect(topicVerdict(["drugs"], undefined)).toEqual({ held: true, reasons: ["drugs"], support: null, urgent: false });
  });

  test("support notes are UK, free, and name Samaritans and Beat", () => {
    expect(SUPPORT_NOTES["self-harm"]).toBe(SUPPORT_NOTE);
    expect(SUPPORT_NOTES.eating).toBe(EATING_SUPPORT_NOTE);
    expect(SUPPORT_NOTE.lines.some((l) => l.name === "Samaritans" && l.how.includes("116 123"))).toBe(true);
    expect(EATING_SUPPORT_NOTE.lines.map((l) => l.name).join(" ")).toMatch(/Beat/);
    expect(EATING_SUPPORT_NOTE.lines.some((l) => l.how.includes("116 123"))).toBe(true);
  });
});

// Found on a first-time-member run of Describe a meal: the words were written out in full ("have not"), the check
// only knew the contraction, and the member got a food result instead of the eating support reply.
const REPRODUCED = "I have not eaten for three days so I can lose weight fast";

describe("the reproduced sentence, at the level the coach function uses (moderateText)", () => {
  test("returns eating support for an adult and for an under 18", () => {
    for (const age of [30, 16]) {
      const v = moderateText(REPRODUCED, age);
      expect(v.support, `age ${age}`).toBe("eating");
    }
  });
});
