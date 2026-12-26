// The 4Core Plus Not now list on the phone (lib/plus-not-now-store.ts), run against an in-memory AsyncStorage: each
// member has their own key, so one member's Not now never hides a card for another on the same phone, and sign-out
// removes the member's key from the phone.
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { plusOfferDecision, PLUS_NOWHERE_BUSY } from "@4core/core/plus-offers";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { forgetPlusPrompts, loadNotNow, notNowKey, notNowList, saveNotNow } from "../src/lib/plus-not-now-store";

const DAY = "2027-01-10";
let disk: Map<string, string>;
const spies: Array<{ mockRestore: () => void }> = [];

beforeEach(() => {
  disk = new Map();
  spies.push(
    spyOn(AsyncStorage, "getItem").mockImplementation(async (k: string) => disk.get(k) ?? null),
    spyOn(AsyncStorage, "setItem").mockImplementation(async (k: string, v: string) => void disk.set(k, v)),
    spyOn(AsyncStorage, "removeItem").mockImplementation(async (k: string) => void disk.delete(k)),
  );
});
afterEach(async () => {
  await forgetPlusPrompts(notNowList().uid);
  for (const s of spies.splice(0)) s.mockRestore();
});

/** What the gate says for this member's loaded list. */
const coachCardShows = () =>
  plusOfferDecision("coachLimit", { flagOn: true, adult: true, hasPlus: false, where: PLUS_NOWHERE_BUSY, dismissed: notNowList().dismissed, today: DAY }).show;

describe("the Not now list", () => {
  test("is kept under the member's own key", async () => {
    await loadNotNow("member-a");
    await saveNotNow("member-a", [{ entry: "coachLimit", day: DAY }]);
    expect([...disk.keys()]).toEqual([notNowKey("member-a")]);
    expect(notNowKey("member-a")).not.toBe(notNowKey("member-b"));
  });

  test("one member's Not now never hides a card for another member on the same phone", async () => {
    await loadNotNow("member-a");
    await saveNotNow("member-a", [{ entry: "coachLimit", day: DAY }]);
    expect(coachCardShows()).toBe(false);
    // Member b signs in on the same phone: their own list, empty, so the card shows for them.
    await loadNotNow("member-b");
    expect(notNowList()).toEqual({ uid: "member-b", dismissed: [], loaded: true });
    expect(coachCardShows()).toBe(true);
    // A late save for member a while b is signed in changes nothing for b.
    await saveNotNow("member-a", [{ entry: "recapLast", day: DAY }]);
    expect(notNowList().dismissed).toEqual([]);
    // Member a back: their own close is still theirs.
    await loadNotNow("member-a");
    expect(coachCardShows()).toBe(false);
  });

  test("sign-out removes the member's key from the phone, and the list from memory", async () => {
    await loadNotNow("member-a");
    await saveNotNow("member-a", [{ entry: "coachLimit", day: DAY }]);
    await loadNotNow("member-b");
    await saveNotNow("member-b", [{ entry: "recapLast", day: DAY }]);
    await forgetPlusPrompts("member-b");
    expect(disk.has(notNowKey("member-b"))).toBe(false);
    expect(notNowList()).toEqual({ uid: null, dismissed: [], loaded: false });
    // Only that member's: member a's list stays until they sign out.
    expect(disk.has(notNowKey("member-a"))).toBe(true);
  });

  test("sign-out calls it", () => {
    const signOut = readFileSync(join(import.meta.dir, "../src/lib/sign-out.ts"), "utf8");
    expect(signOut).toMatch(/await forgetPlusPrompts\(/);
  });
});
