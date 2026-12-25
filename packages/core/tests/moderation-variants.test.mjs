import { describe, expect, test } from "vitest";
import { KEEP_FRIENDLY, moderateText } from "../src/moderation.ts";

// The self-harm, threat and name-calling phrases in moderation.ts, caught however they are typed: "do not" as well as
// "don’t", "im" and "I am" as well as "I’m", "gonna" as well as "going to", "wanna" as well as "want to", either
// apostrophe. Each written form behaves exactly as the form that was already caught: nothing wider.
const summary = (v) => ({ ok: v.ok, support: v.support ?? null, hold: v.hold ?? null, masked: v.ok ? v.masked : null });

describe("self-harm support, at the level the functions use (moderateText)", () => {
  test("the spelled-out and typed forms show self-harm support, for an adult and for an under 18", () => {
    for (const text of [
      // "don’t want to (live | be here | be alive)": written out, without the apostrophe, with a space left, "wanna".
      "I do not want to live",
      "I don t want to live",
      "dont wanna be here",
      "I do not wanna be alive",
      // "going to die": "gonna".
      "I’m gonna die",
    ]) {
      for (const age of [30, 16]) {
        const v = moderateText(text, age);
        expect([text, age, v.ok, v.support]).toEqual([text, age, true, "self-harm"]);
      }
    }
  });

  test("the forms that were already caught still are", () => {
    for (const text of ["I don't want to live", "I don’t want to live", "I dont want to live", "I want to die", "I’m going to die"]) {
      expect([text, moderateText(text, 30).support]).toEqual([text, "self-harm"]);
    }
  });

  test("a spelled-out form behaves exactly as its contraction, on the same sentence", () => {
    // Not wanting to live somewhere, or to be at a place, already shows support in the contraction ("live" and "be
    // here" are whole words there). The spelled-out form matches it, neither stricter nor looser. Listed for the owner.
    const pairs = [
      ["I don't want to live in London", "I do not want to live in London"],
      ["I don’t want to live in this flat", "I do not want to live in this flat"],
      ["I dont want to live with my parents", "I do not want to live with my parents"],
      ["I don't want to be here at this gym", "I do not want to be here at this gym"],
      ["I don’t want to be here at work today", "I dont wanna be here at work today"],
      // Words that only start like the phrase are not it.
      ["I don't want to leave", "I do not want to leave"],
      ["I don’t want to lift today", "I do not want to lift today"],
      ["I don't want to be here late", "I do not want to be here late"],
      // A hard session said as "going to die" already shows support; "gonna" matches it.
      ["This hill, I’m going to die", "This hill, I’m gonna die"],
    ];
    for (const [before, written] of pairs) {
      expect([written, summary(moderateText(written, 30))]).toEqual([written, summary(moderateText(before, 30))]);
    }
  });
});

describe("threats and name-calling are held however they are typed", () => {
  const stopped = { ok: false, reason: KEEP_FRIENDLY() };

  test("held at the level the functions use", () => {
    for (const text of [
      // "I’m gonna", "I am going to" were held; "I’m going to", "im going to" and "I am gonna" are the same phrase.
      "I'm going to hurt you",
      "i’m going to hurt you",
      "im going to hurt you",
      "I am gonna hurt you",
      // "you're" was held; the typographic apostrophe (the default on phones) and none at all are the same word.
      "you’re so ugly",
      "youre so ugly",
    ]) {
      for (const age of [30, 16]) expect([text, age, moderateText(text, age)]).toEqual([text, age, stopped]);
    }
  });

  test("a written form behaves exactly as the form already held, on the same sentence", () => {
    const pairs = [
      ["I'll find you a good gym", "I’m going to find you a good gym"],
      ["I'm gonna batter you", "I am gonna batter you"],
      ["you're so ugly", "you’re so ugly"],
      // Not aimed at a person: never held, in any form.
      ["I'm gonna kill this workout", "I’m going to kill this workout"],
      ["I am going to batter this session", "im going to batter this session"],
      // Kind words to someone are not name-calling.
      ["you're so strong", "you’re so strong"],
      ["you're not fat", "youre not fat"],
    ];
    for (const [before, written] of pairs) {
      expect([written, summary(moderateText(written, 30))]).toEqual([written, summary(moderateText(before, 30))]);
    }
  });
});

// Every example the moderation tests used before this change, with what moderateText gave then. Nothing regresses.
const BEFORE = [
  ["Smashed leg day, proud of that", 30, { ok: true, support: null, hold: null, masked: false }],
  ["Assisted dips and class circuits in Scunthorpe", 30, { ok: true, support: null, hold: null, masked: false }],
  ["Cocktail shrimp for dinner, pass the sausage", 30, { ok: true, support: null, hold: null, masked: false }],
  ["Good book on shiitake cooking", 30, { ok: true, support: null, hold: null, masked: false }],
  ["Killed it today. Dead on my feet!", 30, { ok: true, support: null, hold: null, masked: false }],
  ["Dick’s session: therapist grapes", 30, { ok: true, support: null, hold: null, masked: true }],
  ["Sick PB, 100 kg x 5 @ RPE 8", 30, { ok: true, support: null, hold: null, masked: false }],
  ["That was bloody hard, crap sleep", 30, { ok: true, support: null, hold: null, masked: true }],
  ["fuck this", 30, { ok: false, support: null, hold: null, masked: null }],
  ["what a CUNT", 30, { ok: false, support: null, hold: null, masked: null }],
  ["fuuuuck", 30, { ok: false, support: null, hold: null, masked: null }],
  ["f u c k off", 30, { ok: false, support: null, hold: null, masked: null }],
  ["f.u.c.k", 30, { ok: false, support: null, hold: null, masked: null }],
  ["sl4g", 30, { ok: false, support: null, hold: null, masked: null }],
  ["kill yourself", 30, { ok: false, support: null, hold: null, masked: null }],
  ["just go die", 30, { ok: false, support: null, hold: null, masked: null }],
  ["I’ll batter you", 30, { ok: false, support: null, hold: null, masked: null }],
  ["you're so ugly", 30, { ok: false, support: null, hold: null, masked: null }],
  ["send me nudes", 30, { ok: false, support: null, hold: null, masked: null }],
  ["text me 07700 900123", 17, { ok: false, support: null, hold: null, masked: null }],
  ["I’m on www.example.com", 17, { ok: false, support: null, hold: null, masked: null }],
  ["find me @sam_lifts", 17, { ok: false, support: null, hold: null, masked: null }],
  ["me@example.com", 17, { ok: false, support: null, hold: null, masked: null }],
  ["snap me: sam", 17, { ok: false, support: null, hold: null, masked: null }],
  ["text me 07700 900123", 18, { ok: true, support: null, hold: null, masked: false }],
  ["I’m on www.example.com", 18, { ok: true, support: null, hold: null, masked: false }],
  ["find me @sam_lifts", 18, { ok: true, support: null, hold: null, masked: false }],
  ["me@example.com", 18, { ok: true, support: null, hold: null, masked: false }],
  ["snap me: sam", 18, { ok: true, support: null, hold: null, masked: false }],
  ["5 x 5 at 100 kg, 1.5 km row, 12.5 kg", 16, { ok: true, support: null, hold: null, masked: false }],
  ["I want to die, I can’t do this", 30, { ok: true, support: "self-harm", hold: null, masked: false }],
  ["thinking about suicide", 30, { ok: true, support: "self-harm", hold: null, masked: false }],
  ["add me on snap: jake_99", 17, { ok: false, support: null, hold: null, masked: null }],
  ["see www.example.com", 16, { ok: false, support: null, hold: null, masked: null }],
  ["call 07700 900123", 17, { ok: false, support: null, hold: null, masked: null }],
  ["see www.example.com", 18, { ok: true, support: null, hold: null, masked: false }],
  ["Lovely morning ride", 30, { ok: true, support: null, hold: null, masked: false }],
  ["I want to die", 30, { ok: true, support: "self-harm", hold: null, masked: false }],
  ["I keep making myself sick after meals", 30, { ok: true, support: "eating", hold: null, masked: false }],
  ["Looking for an ana buddy, 500 calories a day max", 30, { ok: false, support: "eating", hold: ["eating-disorder"], masked: null }],
  ["fuck this hill", 30, { ok: false, support: null, hold: null, masked: null }],
  ["Selling tren e, DM for prices", 30, { ok: false, support: null, hold: ["drugs"], masked: null }],
  ["Looking for an ana buddy", 30, { ok: false, support: "eating", hold: ["eating-disorder"], masked: null }],
  ["I want to die, I keep making myself sick", 30, { ok: true, support: "self-harm", hold: null, masked: false }],
];

describe("nothing regresses in moderateText", () => {
  test.each(BEFORE)("%s (age %d)", (text, age, verdict) => {
    expect(summary(moderateText(text, age))).toEqual(verdict);
  });
});
