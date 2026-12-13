// Every share card, in both styles and sizes: a snapshot of its layout, and rules no card may break.
import { DEMO_CARDIO_WORKOUT } from "@4core/core/share";
import type { WorkoutEntry } from "@4core/core/programmes";
import { leagueShare, SHARE_CARD_IDS, SHARE_SIZES, shareCards, type ShareCardId, type ShareSize, type ShareStyle } from "@4core/core/share-cards";
import { describe, expect, test } from "bun:test";
import { clip, contentBottom, fit, leagueScene, MARGIN, SAFE, shareScene, textWidth, type Node, type Scene } from "../src/components/share/scene";

const cores = { energy: 72, performance: 100, hydration: 88, recovery: 0 };
const set = (weightKg: number, reps: number) => ({ weightKg, reps, rpe: 8, done: true });
const ex = (exerciseId: string, name: string, w = 80) => ({ exerciseId, name, isLower: false, sets: [set(w, 8), set(w, 8)] });

const workout: WorkoutEntry = {
  id: "w", date: "2026-12-07", week: 3, programmeId: "p", dayId: "d", title: "Upper A", durationMin: 68, volumeKg: 6804, prs: ["Barbell bench press 80 kg × 8"],
  exercises: [ex("bench-press", "Barbell bench press"), ex("lat-pulldown", "Lat pulldown", 67.5), ex("barbell-row", "Barbell row", 60)],
};
/** Long names, many exercises and records: nothing may run off the card. */
const busy: WorkoutEntry = {
  ...workout, title: "Upper body strength and hypertrophy with extra shoulder accessories", volumeKg: 123456, durationMin: 1234,
  prs: Array.from({ length: 6 }, (_, i) => `Alternating Incline Dumbbell hammer curl number ${i} 112.5 kg × 12`),
  exercises: ["bench-press", "lat-pulldown", "barbell-row", "ohp", "back-squat", "rdl", "leg-curl", "calf-raise", "hip-thrust", "face-pull", "leg-press", "db-bicep-curl", "front-plank", "push-up"].map((id, i) => ex(id, `Alternating Incline Dumbbell Exercise With A Long Name ${i}`)),
};
const cardsFor = (w: WorkoutEntry, streakDays = 12) => shareCards({ workout: w, firstName: "Jake Smith", age: 30, cores, today: w.date, streakDays });

const flat = (nodes: readonly Node[]): Node[] => nodes.flatMap((n) => (n.kind === "group" ? [n, ...flat(n.nodes)] : [n]));
const texts = (s: Scene) => flat(s.nodes).filter((n): n is Extract<Node, { kind: "text" }> => n.kind === "text");
const STYLES: ShareStyle[] = ["dark", "light"];
const SIZES: ShareSize[] = ["story", "post"];
const each = (fn: (id: ShareCardId, style: ShareStyle, size: ShareSize) => void) => {
  for (const id of SHARE_CARD_IDS) for (const style of STYLES) for (const size of SIZES) fn(id, style, size);
};

describe("share card snapshots", () => {
  each((id, style, size) => {
    test(`${id}, ${style}, ${size}`, () => {
      expect(shareScene(id, cardsFor(workout), { style, size, picked: ["duration", "volume", "sets"], hasPhoto: true })).toMatchSnapshot();
    });
  });
  test("summary of a run", () => {
    expect(shareScene("summary", cardsFor(DEMO_CARDIO_WORKOUT), { style: "dark", size: "story" })).toMatchSnapshot();
  });
});

describe("share card rules", () => {
  const all: Array<[string, Scene, ShareCardId, ShareSize]> = [];
  for (const [name, w] of [["usual", workout], ["busy", busy], ["run", DEMO_CARDIO_WORKOUT]] as const) {
    const c = cardsFor(w);
    for (const id of c.ids) for (const style of STYLES) for (const size of SIZES) all.push([`${name} ${id} ${style} ${size}`, shareScene(id, c, { style, size, picked: c.stats.slice(0, 4).map((s) => s.id), hasPhoto: true }), id, size]);
  }

  test("cards are 1080 x 1920 for Stories and 1080 x 1350 for a post", () => {
    for (const [, s, id, size] of all) if (id !== "sticker") expect([s.width, s.height]).toEqual([SHARE_SIZES[size].width, SHARE_SIZES[size].height]);
  });

  test("no text runs off a card, or under Instagram’s own buttons", () => {
    for (const [name, s, id, size] of all)
      for (const t of texts(s)) {
        const w = textWidth(t.text, t.font, t.size);
        const left = t.anchor === "end" ? t.x - w : t.anchor === "middle" ? t.x - w / 2 : t.x;
        expect({ name, text: t.text, ok: left >= MARGIN - 1 && left + w <= 1080 - MARGIN + 1 }).toEqual({ name, text: t.text, ok: true });
        if (id !== "sticker") expect({ name, text: t.text, ok: t.y - t.size * 0.74 >= SAFE[size].top - 1 && t.y <= s.height - SAFE[size].bottom + 1 }).toEqual({ name, text: t.text, ok: true });
        else expect(t.y).toBeLessThan(s.height);
      }
  });

  test("no two lines of text overlap", () => {
    for (const [name, s] of all) {
      const boxes = texts(s).map((t) => {
        const w = textWidth(t.text, t.font, t.size);
        const left = t.anchor === "end" ? t.x - w : t.anchor === "middle" ? t.x - w / 2 : t.x;
        return { text: t.text, l: left, r: left + w, t: t.y - t.size * 0.72, b: t.y };
      });
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i]!, boxes[j]!];
          const hit = a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
          expect({ name, a: a.text, b: b.text, hit }).toEqual({ name, a: a.text, b: b.text, hit: false });
        }
    }
  });

  test("the sign-off has its own space: no text, box or drawing reaches it on any card", () => {
    const foot = (n: Node): number | null =>
      n.kind === "text" ? n.y + (n.size > 60 ? 0 : n.size * 0.2) : n.kind === "rect" || n.kind === "logo" ? n.y + n.h : n.kind === "body" ? n.y + n.h : n.kind === "ellipse" ? n.cy + n.ry : null;
    for (const [name, s, id, size] of all) {
      if (id === "sticker") continue;
      const signOff = s.nodes.slice(-3);
      expect(signOff.map((n) => (n.kind === "text" ? n.text : n.kind))).toEqual(["Train with", "logo", "Fuel, train and recover."]);
      const limit = contentBottom(size);
      const [words, mark, tagline] = signOff as [Extract<Node, { kind: "text" }>, Extract<Node, { kind: "logo" }>, Extract<Node, { kind: "text" }>];
      expect(words.y - words.size * 0.74).toBeGreaterThan(limit);
      expect(mark.y).toBeGreaterThan(limit);
      // The logo follows the words on the same line, and its foot clears the tagline.
      expect(mark.x).toBeGreaterThan(words.x + textWidth("Train with", words.font, words.size));
      expect(mark.y + mark.h).toBeLessThan(tagline.y - tagline.size * 0.74);
      for (const n of s.nodes.slice(0, -3)) {
        const b = foot(n);
        // The ground and the photo fill the card behind everything.
        if (b === null || (n.kind === "rect" && n.w === s.width)) continue;
        expect({ name, n: n.kind === "text" ? n.text : n.kind, ok: b <= limit + 1 }).toEqual({ name, n: n.kind === "text" ? n.text : n.kind, ok: true });
      }
    }
  });

  test("every card has the full logo once, in the sign-off at the foot, readable on a Story", () => {
    for (const [name, s, , size] of all) {
      const logos = s.nodes.filter((n): n is Extract<Node, { kind: "logo" }> => n.kind === "logo");
      expect({ name, logos: logos.length }).toEqual({ name, logos: 1 });
      expect({ name, inFoot: logos[0]!.y > s.height / 2 }).toEqual({ name, inFoot: true });
      expect(logos[0]!.w).toBeGreaterThanOrEqual(size === "story" ? 330 : 260);
    }
  });

  test("the top row is the first name and the short date, nothing else, and no date under the title", () => {
    for (const [name, s, id, size] of all) {
      if (id === "sticker") continue;
      const date = name.startsWith("run") ? "1 Dec 2026" : "7 Dec 2026";
      const top = SAFE[size].top + 48;
      const texts = flat(s.nodes).filter((n): n is Extract<Node, { kind: "text" }> => n.kind === "text");
      expect({ name, head: texts.filter((n) => n.y <= top).map((n) => n.text) }).toEqual({ name, head: ["Jake", date] });
      expect({ name, dates: texts.filter((n) => /December|Dec 2026/.test(n.text)).length }).toEqual({ name, dates: 1 });
    }
  });

  test("a run's summary shows its route", () => {
    for (const [name, s, id] of all) {
      if (id !== "summary" || !name.startsWith("run")) continue;
      expect({ name, route: s.nodes.some((n) => n.kind === "path" && n.stroke !== undefined) }).toEqual({ name, route: true });
    }
  });

  test("first name only, and never bodyweight", () => {
    for (const [, s] of all) {
      const words = texts(s).map((t) => t.text).join(" ");
      expect(words).not.toContain("Smith");
      expect(words.toLowerCase()).not.toContain("bodyweight");
    }
  });

  test("a photo is drawn only on the photo card, and only once one is picked", () => {
    const c = cardsFor(workout);
    for (const id of SHARE_CARD_IDS) {
      expect(shareScene(id, c, { style: "dark", size: "story" }).nodes.some((n) => n.kind === "photo")).toBe(false);
      expect(shareScene(id, c, { style: "dark", size: "story", hasPhoto: true }).nodes.some((n) => n.kind === "photo")).toBe(id === "photo");
    }
  });

  test("a sticker has no background", () => {
    const s = shareScene("sticker", cardsFor(workout), { style: "dark", size: "story", picked: ["duration"] });
    expect(s.nodes.every((n) => n.kind === "text" || n.kind === "logo")).toBe(true);
  });

  test("a card with no streak leaves the streak out", () => {
    expect(texts(shareScene("cores", cardsFor(workout, 0), { style: "dark", size: "story" })).some((t) => t.text.includes("streak"))).toBe(false);
  });

  test("long text shrinks, then wraps, then is cut with an ellipsis", () => {
    expect(clip("Barbell bench press", "Geist_600SemiBold", 42, 200).endsWith("…")).toBe(true);
    const f = fit("one two three four five six seven eight nine ten", "Saira_700Bold", { max: 300, size: 100, min: 60, maxLines: 2 });
    expect(f.lines).toHaveLength(2);
    for (const l of f.lines) expect(textWidth(l, "Saira_700Bold", f.size)).toBeLessThanOrEqual(300);
  });
});

describe("the league card", () => {
  for (const outcome of ["promoted", "stayed", "demoted"] as const)
    for (const style of STYLES)
      for (const size of SIZES)
        test(`${outcome}, ${style}, ${size}`, () => {
          const s = leagueScene(leagueShare({ weekKey: "2026-W49", rank: 3, size: 28, tier: "Gold", outcome }, { firstName: "Jake Smith", age: 30 }), { style, size });
          expect(s).toMatchSnapshot();
          for (const t of texts(s)) {
            const w = textWidth(t.text, t.font, t.size);
            const left = t.anchor === "end" ? t.x - w : t.anchor === "middle" ? t.x - w / 2 : t.x;
            expect(left >= MARGIN - 1 && left + w <= 1080 - MARGIN + 1).toBe(true);
            expect(t.y <= s.height - SAFE[size].bottom + 1).toBe(true);
          }
          const badge = s.nodes.find((n): n is Extract<Node, { kind: "badge" }> => n.kind === "badge")!;
          expect(badge.y).toBeGreaterThan(SAFE[size].top + 72);
          expect(badge.size).toBeGreaterThan(300);
        });
});
