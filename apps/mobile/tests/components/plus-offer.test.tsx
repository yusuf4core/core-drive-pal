// 4Core Plus offers through the hook that decides, records and draws them (usePlusOfferFrom, which usePlusOffer hands
// what the phone knows). A free adult whose store and server row have both answered “no Plus” is offered Plus; while an
// answer is not in, has failed, or the store cannot be asked or is not set up in this build, nothing is offered and
// nothing recorded. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { render } from "@testing-library/react-native/pure";
import { PLUS_NOWHERE_BUSY, type PlusEntry, type PromptRecord, type StoreReply } from "@4core/core/plus-offers";
import { Text } from "react-native";
import { usePlusOfferFrom, type PlusOfferContext } from "../../src/lib/plus-offer-state";

const NOON = Date.parse("2027-01-10T12:00:00Z");
type Answer = "pending" | "error" | "success";
type Case = { row?: Answer; store?: Answer; storeReply?: StoreReply; kind?: string | null; adult?: boolean | null; history?: PromptRecord[]; busy?: boolean };

function context(x: Case, saved: PromptRecord[][]): PlusOfferContext {
  const history = x.history ?? [];
  return {
    flagOn: true,
    uid: "member",
    adult: x.adult === undefined ? true : x.adult,
    kind: x.kind === undefined ? "free" : x.kind,
    answers: { row: x.row ?? "success", store: x.store ?? "success", storeReply: x.storeReply === undefined ? "answered" : x.storeReply },
    where: x.busy ? { ...PLUS_NOWHERE_BUSY, workout: true } : PLUS_NOWHERE_BUSY,
    whereKnown: true,
    list: { uid: "member", history, loaded: true },
    latest: () => saved.at(-1) ?? history,
    save: (h) => void saved.push(h),
    now: () => NOON,
  };
}

function Probe({ entry, c }: { entry: PlusEntry; c: PlusOfferContext }) {
  const offer = usePlusOfferFrom(entry, c);
  return <Text>{offer.show ? "offered" : "nothing"}</Text>;
}

/** Renders the entry point, then again with whatever it saved, as the shared list does on the phone. */
async function offered(entry: PlusEntry, x: Case): Promise<{ shown: boolean; saved: PromptRecord[][] }> {
  const saved: PromptRecord[][] = [];
  const ui = await render(<Probe entry={entry} c={context(x, saved)} />);
  if (saved.length) await ui.rerender(<Probe entry={entry} c={context({ ...x, history: saved.at(-1) }, saved)} />);
  return { shown: ui.queryByText("offered") !== null, saved };
}

describe("a free adult whose store has answered", () => {
  test("is offered the coach limit card, and that day's prompt is recorded once", async () => {
    const r = await offered("coachLimit", {});
    expect(r.shown).toBe(true);
    expect(r.saved).toEqual([[{ entry: "coachLimit", day: "2027-01-10" }]]);
  });
  test("is offered the Profile card and the recap mention", async () => {
    expect((await offered("profileCard", {})).shown).toBe(true);
    expect((await offered("recapLast", {})).shown).toBe(true);
    expect((await offered("wrappedLast", {})).shown).toBe(true);
  });
  test("a former member (ended) is offered it too", async () => {
    expect((await offered("coachLimit", { kind: "ended" })).shown).toBe(true);
  });
});

describe("nothing offered and nothing recorded until both have answered", () => {
  const cases: Record<string, Case> = {
    "the store is still being asked (a Plus member reads free meanwhile)": { store: "pending", storeReply: null },
    "the server row is still loading": { row: "pending" },
    "the server row failed": { row: "error" },
    "the store could not be asked (offline or an error)": { storeReply: "unreachable" },
    "the store is not set up in this build (no key): nothing could be bought": { kind: "unavailable", storeReply: "unreachable" },
    "the age is not known": { adult: null },
  };
  for (const [name, x] of Object.entries(cases)) {
    test(name, async () => {
      for (const entry of ["coachLimit", "profileCard", "recapLast", "wrappedLast"] as const) {
        const r = await offered(entry, x);
        expect({ entry, shown: r.shown, saved: r.saved }).toEqual({ entry, shown: false, saved: [] });
      }
    });
  }
  test("a Plus member who has answered is never offered Plus", async () => {
    for (const entry of ["coachLimit", "profileCard", "recapLast"] as const) expect((await offered(entry, { kind: "plus" })).shown).toBe(false);
  });
  test("an under 18 and a busy member are offered nothing", async () => {
    expect((await offered("coachLimit", { adult: false, kind: "youth" })).shown).toBe(false);
    expect((await offered("coachLimit", { busy: true })).shown).toBe(false);
  });
});
