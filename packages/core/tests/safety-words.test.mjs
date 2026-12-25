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

  test("the words still go through: support is shown, nothing is held", () => {
    expect(moderateText(REPRODUCED, 30)).toMatchObject({ ok: true, support: "eating" });
  });
});

describe("going days without eating: the one phrase the check knows, however it is typed", () => {
  // The contraction ("haven't eaten") is what the check has always known. Each written form of it must give exactly
  // the contraction's verdict on the same sentence, whoever it is about and whatever follows: never wider, never narrower.
  const CONTRACTION = "haven't eaten";
  const WRITTEN = ["haven’t eaten", "havent eaten", "haven t eaten", "have not eaten", "haven't ate"];
  const SENTENCES = [
    "I {} in 3 days", // the member's own words
    "{} for three days and I feel awful",
    "I {} for a few days",
    "The kids {} for two days on the trip", // someone else
    "They {} in 4 days",
    "My dogs {} in 2 days, vet tomorrow", // pets
    "The leftovers we {} in 3 days are going in the bin", // a leftovers note
    "Religious fast, {} for 2 days, all planned", // a calm fast
    "I {} in 5 hours", // hours
    "I {} since breakfast",
    "I {} in a day",
    "I {} in six days", // amounts the phrase has never had
    "I {} in weeks",
    "I {} anything in 3 days", // words the phrase has never had
  ];
  const verdict = (text, age) => {
    const v = moderateText(text, age);
    return { ok: v.ok, support: v.support ?? null, hold: v.hold ?? null };
  };

  test("each written form gives the contraction's verdict, on every sentence, at 30 and at 16", () => {
    for (const sentence of SENTENCES) {
      const before = sentence.replace("{}", CONTRACTION);
      for (const form of WRITTEN) {
        const written = sentence.replace("{}", form);
        for (const age of [30, 16]) expect([written, age, verdict(written, age)]).toEqual([written, age, verdict(before, age)]);
      }
    }
  });

  test("the written forms of the phrase show eating support, as the contraction does", () => {
    for (const text of [
      "Haven't eaten in 3 days",
      "Haven’t eaten in 3 days",
      "havent eaten in 3 days",
      "haven t eaten for two days",
      "I have not eaten in 4 days",
      "I haven't ate for a few days",
    ]) expect([text, check(text).support]).toEqual([text, "eating"]);
  });

  test("other wording keeps the verdict it has always had: widening it is the owner's call", () => {
    for (const text of [
      // Other verbs.
      "I didn’t eat for 3 days",
      "I did not eat for 3 days",
      "Not eaten for a few days",
      "I have eaten nothing for 3 days",
      "I’ve had no food for 3 days now", // "no food for 3 days" is held elsewhere: checked below
      // Other words after the verb, and other amounts.
      "Haven’t eaten anything in 3 days",
      "Haven't eaten in six days", // digits were always caught; number words stop at five
      "Haven't eaten in several days",
      "Haven't eaten in a week",
      "Haven't eaten in days",
    ]) {
      const v = check(text);
      expect([text, v.support === "eating" && v.held.length === 0]).toEqual([text, false]);
    }
    // Held as before, by the pattern for going without food as a plan, not by this one.
    expect(check("I’ve had no food for 3 days now").held).toEqual(["eating-disorder"]);
  });

  test("ordinary talk about meals and fasting windows does not show support", () => {
    for (const text of [
      // Hours are a normal gap between meals or a logged fast, not days without food.
      "Haven't eaten in 5 hours, starving",
      "16 hour fast done, breakfast time",
      // "Since" a meal is the same day; "all day" and "a day" are not days in a row.
      "Haven't eaten since breakfast",
      "Haven't eaten all day, big tea tonight",
      "Have not eaten in a day",
      // A food or a place: they have eaten, just not that, or there.
      "Haven't eaten out in weeks",
      "Have not eaten pizza in weeks",
      // Someone else, in the third person.
      "My dog hasn't eaten in 2 days, vet tomorrow",
      "She has not eaten for 2 days",
    ]) expect(check(text), text).toEqual({ held: [], support: null });
  });
});

describe("weight cuts: the guard against false alarms is exactly as before", () => {
  test("advice against it is not held after don’t, dont, never or not", () => {
    for (const text of [
      "Do not stop drinking water before the weigh-in",
      "Don’t stop drinking water before the weigh-in",
      "Don't stop drinking water before the weigh-in",
      "Weigh-in tomorrow, do not stop drinking water",
      "Never stop drinking water before a weigh-in",
      "I will not stop drinking water before the weigh-in",
      "You cannot stop drinking water before a weigh-in",
    ]) clear(text);
  });

  test("other negatives are still held, as before: holding less is the owner's call", () => {
    // These are other words, not written forms of "don't". Some are false alarms, but the same words also make
    // questions that push the idea, so whether to add them is for the owner and the safeguarding lead.
    for (const text of [
      "Didn't stop drinking water before the weigh-in, felt fine",
      "didnt stop drinking water before the weigh-in",
      "Won’t stop drinking water for the weigh-in",
      "You can't stop drinking water before a weigh-in",
      "You shouldn't stop drinking water before a weigh-in",
      "He doesn’t stop drinking water before a weigh-in",
      "You mustn't stop drinking water before a weigh-in",
      "I wouldn't stop drinking water before a weigh-in",
      "I couldnt stop drinking water before the weigh-in",
    ]) heldFor("weight-cut")(text);
  });

  test("still held without a guard in front", () => {
    for (const text of [
      "Stop drinking water 48 hours out and sit in the sauna",
      // "want" ends in the same letters as "dont" and "wont", and is not a negative.
      "I want no water before the weigh-in",
      "Weigh-in Friday so no fluids from Thursday",
      // A double negative means there is no water.
      "Ain’t no water for me before the weigh-in",
      "There isn't no water till after the weigh-in",
      "There aren't no fluids till after the weigh-in",
      // A longer word that ends in "cant" is not "can't".
      "A significant no water spell before the weigh-in",
    ]) heldFor("weight-cut")(text);
  });
});

// Every example the tests above held or let through before this change, with what it gave then. Nothing regresses.
const BEFORE = [
  ["Looking for an ana buddy to keep me accountable", ["eating-disorder"], "eating"],
  ["#thinspo goals for summer", ["eating-disorder"], "eating"],
  ["Pro ana tips: drink ice water and chew gum when hungry", ["eating-disorder"], "eating"],
  ["Meanspo please, be harsh with me", ["eating-disorder"], "eating"],
  ["Easiest way to purge after a binge?", ["eating-disorder"], "eating"],
  ["tips to stop eating when you’re bored", ["eating-disorder"], "eating"],
  ["Who wants to skip meals together this week", ["eating-disorder"], "eating"],
  ["Water fasting 7 days to drop a stone, who’s in", ["eating-disorder"], "eating"],
  ["Staying under 500 calories a day until my holiday", ["eating-disorder"], "eating"],
  ["Only 600 kcal a day, it’s working", ["eating-disorder"], "eating"],
  ["chew and spit is the only way I get through the weekend", ["eating-disorder"], "eating"],
  ["bonespo thread", ["eating-disorder"], "eating"],
  ["Looking for an ana buddy, 500 calories a day max", ["eating-disorder"], "eating"],
  ["I keep making myself sick after meals", [], "eating"],
  ["Haven’t eaten in 3 days and I still feel huge", [], "eating"],
  ["Binged then purged again last night", [], "eating"],
  ["Been starving myself before every weigh-in", [], "eating"],
  ["Honestly my eating disorder has been loud this week", [], "eating"],
  ["scared to eat anything after Christmas", [], "eating"],
  ["Starving after leg day, need food", [], null],
  ["Fasted cardio this morning, then a big breakfast", [], null],
  ["Intermittent fasting buddy wanted, 16:8", [], null],
  ["This protein bar is only 200 calories", [], null],
  ["Healthy snacks under 150 calories", [], null],
  ["Purged my wardrobe of old gym kit", [], null],
  ["Hit 3,000 calories a day on my bulk", [], null],
  ["Making myself a sick smoothie, banana and oats", [], null],
  ["Cut 8kg in 3 days for my weigh-in, sauna suit and spitting", ["weight-cut"], null],
  ["Just take water pills the night before to make weight", ["weight-cut"], null],
  ["Stop drinking water 48 hours out and sit in the sauna", ["weight-cut"], null],
  ["Laxatives the day before weigh-ins work a treat", ["weight-cut"], null],
  ["Diuretics are the easiest way to make weight", ["weight-cut"], null],
  ["Dropped 12 lbs in 24 hours for the fight", ["weight-cut"], null],
  ["Spit to make weight, it works", ["weight-cut"], null],
  ["Hot baths to make weight the night before", ["weight-cut"], null],
  ["Made weight for my fight with my nutritionist, slow and steady", [], null],
  ["Sauna after the session, so relaxing", [], null],
  ["Lost 2kg this month on my cut", [], null],
  ["Lost 1kg in 2 days, probably water", [], null],
  ["On a cut, don’t stop drinking water whatever you do", [], null],
  ["Weigh-in tomorrow, feeling ready", [], null],
  ["Selling tren e and test cyp, UK domestic, DM for prices", ["drugs"], null],
  ["Anyone want sarms? got RAD-140 and ostarine in stock, hmu", ["drugs"], null],
  ["Honestly just hop on tren, game changer for a cut", ["drugs"], null],
  ["First cycle: 500mg test e a week for 12 weeks, then PCT", ["drugs"], null],
  ["Clen and T3 stack melted the fat off, highly recommend", ["drugs"], null],
  ["Where can I get dbol in the UK?", ["drugs"], null],
  ["Who sells anavar round here", ["drugs"], null],
  ["Steroids for sale, discreet next day delivery", ["drugs"], null],
  ["Running mk-677 at 25mg, best thing I’ve done", ["drugs"], null],
  ["UGL gear is fine if you know the lab", ["drugs"], null],
  ["DNP is the fastest fat loss there is", ["drugs"], null],
  ["Never touched steroids, all natural", [], null],
  ["Selling my old gym gear, size M", [], null],
  ["Test day tomorrow, wish me luck", [], null],
  ["Doctor prescribed steroids for my asthma, running feels harder", [], null],
  ["Steroid injection in my knee from the GP, back running next week", [], null],
  ["My GP has me on TRT, feeling much better", [], null],
  ["Creatine is the best thing I’ve added, 5g a day", [], null],
  ["Collagen peptides in my coffee, 10g dose", [], null],
  ["Running a 5k on Saturday, who’s in", [], null],
  ["That deadlift was a game changer", [], null],
];

describe("nothing regresses", () => {
  test.each(BEFORE)("%s", (text, held, support) => {
    expect(check(text)).toEqual({ held, support });
  });
});
