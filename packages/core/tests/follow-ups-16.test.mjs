// Follow-ups 16: whole sentences in place of pieces with a trailing space, and a pause a screen reader can hear
// between paragraphs.
import { describe, expect, it } from "bun:test";
import { RESOURCES } from "../src/language-files.ts";
import { t } from "../src/i18n.ts";
import { chatRowLabel } from "../src/messages.ts";
import { howWorkedOut } from "../src/how-worked-out.ts";

const leaves = (node, path = []) =>
  typeof node === "string" ? [[path.join("."), node]] : Array.isArray(node) ? [] : Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));
const all = () => Object.entries(RESOURCES).flatMap(([lang, files]) => Object.entries(files).flatMap(([ns, tree]) => leaves(tree).map(([k, v]) => [`${lang}/${ns}/${k}`, v])));

describe("a chat in the list, read aloud, is one sentence", () => {
  const row = (unread, muted) => chatRowLabel({ title: "Sam", preview: "See you at 6", unread, muted });

  it("reads as it did, without a trailing space", () => {
    expect(row(0, false)).toBe("Sam. See you at 6.");
    expect(row(0, true)).toBe("Sam. See you at 6. Muted.");
    expect(row(1, false)).toBe("Sam. See you at 6. 1 unread.");
    expect(row(3, false)).toBe("Sam. See you at 6. 3 unread.");
    expect(row(2, true)).toBe("Sam. See you at 6. 2 unread. Muted.");
  });

  it("has a plural form for each line with a count", () => {
    const m = RESOURCES["en-GB"].squad.messages;
    for (const k of ["chatRowUnread", "chatRowUnreadMuted"]) expect([typeof m[`${k}_one`], typeof m[`${k}_other`]]).toEqual(["string", "string"]);
  });
});

describe("the week line and the XP table read as before, from whole phrases", () => {
  it("“On track” and the muscles still to come are one sentence, singular and plural", () => {
    expect(t("train:muscleMap.onTrackStillToCome", { count: 1 })).toBe("On track. 1 muscle still to come.");
    expect(t("train:muscleMap.onTrackStillToCome", { count: 3 })).toBe("On track. 3 muscles still to come.");
  });

  it("every XP rate is one phrase, the same words as before", () => {
    const rows = Object.fromEntries(howWorkedOut("xp").tables[0].rows);
    expect(rows["Meal logged"]).toBe("10, up to 4 a day");
    expect(rows["Three meals in a day"]).toBe("20 a day");
    expect(rows["Workout finished"]).toBe("Up to 50, up to 2 a day");
    expect(rows["Personal best"]).toBe("10, up to 3 a workout");
    expect(t("train:howWorkedOut.xpUpTo", { xp: 50, scope: "day" })).toBe("Up to 50 a day");
  });
});

describe("no pieces with a space at the edge", () => {
  it("only the two left on purpose start or end with a space", () => {
    const edges = all().filter(([, v]) => /^ | $/.test(v)).map(([k]) => k).sort();
    expect(edges).toEqual([
      // Crash-report breadcrumbs, never shown to a member.
      "en-GB/screens/lib.breadcrumbs.msAfterSave",
      // Onboarding is the owner's to change.
      "en-GB/screens/onboarding.join.thisTurnsSquadOn",
    ]);
  });
});

describe("a screen reader pauses between paragraphs", () => {
  // VoiceOver read the Delete account warning as “undone.It doesn’t”: a line break straight after a full stop is not
  // a gap it hears. A space before the break is not drawn, and gives it the pause.
  it("no line break comes straight after the end of a sentence", () => {
    expect(all().filter(([, v]) => /[.!?:]\n/.test(v)).map(([k]) => k)).toEqual([]);
  });

  it("the Delete account warning is shown as before: two paragraphs, the same words", () => {
    const text = t("screens:settings.account.thisDeletesYourWorkoutsFood");
    const paragraphs = text.split(/\s*\n\n/);
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]).toMatch(/^This deletes your workouts, .* It can’t be undone\.$/);
    expect(paragraphs[1]).toMatch(/^It doesn’t cancel a subscription\. /);
    expect(text).toContain("undone. \n\nIt doesn’t");
  });
});
