// Every share card, in both styles and sizes: a snapshot of its layout, and rules no card may break.
import { DEMO_CARDIO_WORKOUT } from "@4core/core/share";
import type { WorkoutEntry } from "@4core/core/programmes";
import { METRIC, type Units } from "@4core/core/units";
import { PUBLIC_LINK_CARDS } from "@4core/core/share-links";
import { leagueShare, oneOnOneShare, togetherShare, SHARE_CARD_IDS, SHARE_SIZES, shareCards, summaryStats, type ShareCardId, type ShareSize, type ShareStyle } from "@4core/core/share-cards";
import { describe, expect, test } from "bun:test";
import { weeklyRecap, type StoryShare } from "@4core/core/recap";
import { wrappedStats, wrappedStory } from "@4core/core/wrapped";
import { importedEntry } from "@4core/core/activity-sources";
import { clip, contentBottom, fit, leagueScene, MARGIN, oneOnOneScene, storyScene, togetherScene, SAFE, shareScene, textWidth, type Node, type Scene } from "../src/components/share/scene";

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
const cardsFor = (w: WorkoutEntry, streakDays = 12, units?: Units) => shareCards({ workout: w, firstName: "Jake Smith", age: 30, cores, today: w.date, streakDays, units });
const runWith = (cardio: Partial<NonNullable<WorkoutEntry["cardio"]>>, over: Partial<WorkoutEntry> = {}): WorkoutEntry => ({ ...DEMO_CARDIO_WORKOUT, ...over, cardio: { ...DEMO_CARDIO_WORKOUT.cardio!, ...cardio } });
/** A treadmill run, or one with GPS off: stats and no route. */
const indoorRun = runWith({ route: [], source: "Manual" });
/** Strava's terms: its routes are never drawn or shared. */
const stravaRun = runWith({ source: "Strava" });
/** The longest a run's words get. */
const busyRun = runWith({ distanceKm: 42.195, durationSec: 4 * 3600 + 59 * 60 + 59, avgPaceSecKm: 426 }, { title: "Long Sunday run along the river and back through the park", prs: ["Fastest 1 km · 4:05", "Fastest 5 km · 21:30", "Fastest 10 km · 44:12", "Longest run · 42.2 km"] });
/** Logged by time alone: no distance, pace or route. */
const swim = runWith({ activity: "swim", source: "Manual", distanceKm: 0, avgPaceSecKm: 0, route: [], splits: [] }, { title: "Swim", prs: [] });
/** Nothing lifted: bodyweight and assisted work only. */
const bodyweight: WorkoutEntry = { ...workout, prs: [], volumeKg: 5000, exercises: [{ ...ex("push-up", "Push-up", 0) }, { ...ex("assisted-pullup", "Machine assisted pull-up", 30) }] };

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
  test("summary of a run with no route", () => {
    expect(shareScene("summary", cardsFor(indoorRun), { style: "dark", size: "story" })).toMatchSnapshot();
  });
  test("summary of a swim logged by time", () => {
    expect(shareScene("summary", cardsFor(swim), { style: "dark", size: "story" })).toMatchSnapshot();
  });
});

describe("share card rules", () => {
  const all: Array<[string, Scene, ShareCardId, ShareSize]> = [];
  const cases: Array<[string, WorkoutEntry, Units?]> = [["usual", workout], ["busy", busy], ["busy-lb", busy, { ...METRIC, weight: "lb", distance: "mi" }], ["bodyweight", bodyweight], ["run", DEMO_CARDIO_WORKOUT], ["run-indoor", indoorRun], ["run-strava", stravaRun], ["run-swim", swim], ["run-busy", busyRun, { ...METRIC, distance: "mi" }]];
  for (const [name, w, units] of cases) {
    const c = cardsFor(w, 12, units);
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

  const drawsRoute = (s: Scene) => s.nodes.some((n) => n.kind === "path" && n.stroke !== undefined && n.strokeWidth === 14);
  test("a run's summary shows its route", () => {
    for (const [name, s, id] of all) {
      if (id !== "summary" || !name.startsWith("run")) continue;
      const routed = !/^run-(indoor|strava|swim)/.test(name);
      expect({ name, route: drawsRoute(s) }).toEqual({ name, route: routed });
    }
  });

  test("a public link's picture never has a route: every card a link may have, from a GPS run, in every style and size", () => {
    const run = cardsFor(DEMO_CARDIO_WORKOUT);
    expect(run.route).not.toBeNull();
    for (const id of PUBLIC_LINK_CARDS.workout) {
      for (const style of STYLES) for (const size of SIZES) expect({ id, style, size, route: drawsRoute(shareScene(id, run, { style, size, forLink: true })) }).toEqual({ id, style, size, route: false });
    }
    // The stats it shows instead are the ones a link's page lists.
    const linkTexts = texts(shareScene("summary", run, { style: "dark", size: "story", forLink: true })).map((n) => n.text);
    for (const s of summaryStats(run.stats)) expect(linkTexts).toContain(s.value);
  });

  test("a GPS run's Summary for a public link, as a snapshot", () => {
    expect(shareScene("summary", cardsFor(DEMO_CARDIO_WORKOUT), { style: "dark", size: "story", forLink: true })).toMatchSnapshot();
  });

  test("a run with no route, or from Strava, shows its stats with no empty map space", () => {
    for (const [name, s, id] of all) {
      if (!name.startsWith("run-indoor") && !name.startsWith("run-strava")) continue;
      expect({ name, id, route: drawsRoute(s) }).toEqual({ name, id, route: false });
      if (id !== "summary") continue;
      // No empty map space: every box on the summary holds words.
      const words = texts(s);
      const empty = s.nodes.filter((n): n is Extract<Node, { kind: "rect" }> => n.kind === "rect" && n.w < s.width && n.h > 20)
        .filter((r) => !words.some((t) => t.y > r.y && t.y < r.y + r.h && t.x >= r.x - 1 && t.x <= r.x + r.w + 1));
      expect({ name, empty: empty.length }).toEqual({ name, empty: 0 });
      for (const label of ["Duration", "Distance", "Pace"]) expect(texts(s).some((t) => t.text === label)).toBe(true);
    }
    for (const [name, s, id] of all) {
      if (!name.startsWith("run-swim") || id !== "summary") continue;
      const words = texts(s).map((t) => t.text);
      expect({ name, words: words.filter((w) => /complete|Duration|Distance|Pace|^0 /.test(w)) }).toEqual({ name, words: ["Swim complete", "Duration"] });
    }
    for (const w of [indoorRun, stravaRun]) expect(cardsFor(w).ids).not.toContain("route");
  });

  test("a session with nothing lifted hides volume rather than showing 0", () => {
    for (const [name, s] of all) {
      if (!name.startsWith("bodyweight")) continue;
      expect({ name, volume: texts(s).some((t) => t.text === "Volume" || /^0 (kg|lb)$/.test(t.text)) }).toEqual({ name, volume: false });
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

describe("the 1v1 card", () => {
  const cases = [
    { metric: "cores", outcome: "win", myScore: 18, theirScore: 14 },
    { metric: "workouts", outcome: "draw", myScore: 4, theirScore: 4 },
    { metric: "steps", outcome: "loss", myScore: 61234, theirScore: 88410 },
  ] as const;
  for (const r of cases)
    for (const style of STYLES)
      for (const size of SIZES)
        test(`${r.outcome}, ${style}, ${size}`, () => {
          const s = oneOnOneScene(oneOnOneShare({ ...r, endsOn: "2026-12-23" }, { firstName: "Jake Smith", age: 30 }), { style, size });
          expect(s).toMatchSnapshot();
          const top = flat(s.nodes).find((n) => n.kind === "group") as Extract<Node, { kind: "group" }>;
          for (const t of texts(s)) {
            const w = textWidth(t.text, t.font, t.size);
            const left = t.anchor === "end" ? t.x - w : t.anchor === "middle" ? t.x - w / 2 : t.x;
            expect(left >= MARGIN - 1 && left + w <= 1080 - MARGIN + 1).toBe(true);
            expect(t.y <= s.height - SAFE[size].bottom + 1).toBe(true);
          }
          // The friend is never named: only Me and Them.
          expect(texts(s).map((t) => t.text)).toEqual(expect.arrayContaining(["Me", "Them"]));
          expect(top.y).toBeGreaterThan(SAFE[size].top + 72);
        });
});

describe("the training together card", () => {
  const row = (firstName: string, me: boolean, activity: string, sec: number, distanceM: number, source = "GPS") => ({ firstName, me, activity, sec, distanceM, source, finished: true });
  const cases = {
    strength: [row("Jake", true, "strength", 3300, 0, "Manual"), row("Sam", false, "strength", 3000, 0, "Manual"), row("Alex", false, "strength", 2900, 0, "Manual")],
    ride: [row("Jake", true, "ride", 5400, 42300), row("Sam", false, "ride", 5300, 41900)],
    mixed: [row("Jake", true, "swim-pool", 1500, 1000, "Manual"), row("Sam", false, "strength", 3600, 0, "Manual"), row("Alex", false, "row", 1260, 5000, "Manual"), row("Kit", false, "run", 1800, 5100), row("Lou", false, "yoga", 2700, 0, "Manual"), row("Uma", false, "ride", 3000, 20000, "Strava")],
  };
  for (const [name, rows] of Object.entries(cases))
    for (const style of STYLES)
      for (const size of SIZES)
        test(`${name}, ${style}, ${size}`, () => {
          const s = togetherScene(togetherShare({ rows, date: "2026-12-20", unit: "km" }, { firstName: "Jake Smith", age: 30 }), { style, size });
          expect(s).toMatchSnapshot();
          for (const t of texts(s)) {
            const w = textWidth(t.text, t.font, t.size);
            const left = t.anchor === "end" ? t.x - w : t.anchor === "middle" ? t.x - w / 2 : t.x;
            expect(left >= MARGIN - 1 && left + w <= 1080 - MARGIN + 1).toBe(true);
            expect(t.y <= s.height - SAFE[size].bottom + 1).toBe(true);
          }
          // Only the member is named.
          const all = texts(s).map((t) => t.text).join(" ");
          for (const other of ["Sam", "Alex", "Kit", "Lou", "Uma"]) expect(all).not.toContain(other);
        });
});

describe("the weekly recap and Wrapped cards", () => {
  const lifted = (date: string, kg: number): WorkoutEntry => ({ ...workout, id: `l-${date}`, date, prs: [], exercises: [ex("bench-press", "Barbell bench press", kg)] });
  const days = Array.from({ length: 14 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
  const monthRows = {
    month: "2026-11",
    workouts: days.filter((_, i) => i % 2 === 0).map((d) => lifted(d, 80)),
    earlier: [lifted("2026-10-20", 70)],
    // A shared 4 Cores count comes from the core_closed XP events only.
    xp: days.flatMap((d) => [{ event_on: d, xp: 10, type: "meal_logged" }, ...["energy", "performance", "hydration"].map((id) => ({ event_on: d, xp: 10, type: "core_closed", event_key: `core-${id}-${d}` }))]),
    cores: days.map((d) => ({ day: d, energy_pct: 100, performance_pct: 100, hydration_pct: 100, recovery_pct: 40 })),
    foods: [],
  };
  const month = wrappedStats(monthRows);
  const week = weeklyRecap({ from: "2026-12-14", to: "2026-12-20", workouts: [lifted("2026-12-14", 100), lifted("2026-12-16", 102.5)], earlier: [], xp: [{ event_on: "2026-12-14", xp: 1234, type: "workout_finished" }], cores: [], who: { firstName: "Jake Smith", age: 30 }, streakDays: 365 });
  const long: StoryShare = { firstName: "Bartholomew", date: "28 Dec 2026 to 3 Jan 2027", eyebrow: "Most trained muscle", value: "Upper back and lats", title: "worked the most across a very long month of training", detail: "Counted from your working sets, including every single one you logged this month.", art: "double-decker-bus" };
  const shares = [...wrappedStory(month, { firstName: "Jake Smith", age: 30 }).cards, ...week.cards].flatMap((c) => (c.share ? [[`${c.id} ${c.share.eyebrow}`, c.share] as const] : []));
  for (const [name, share] of [...shares, ["long words", long] as const])
    for (const style of STYLES)
      for (const size of SIZES)
        test(`${name}, ${style}, ${size}`, () => {
          const s = storyScene(share, { style, size });
          if (name === "long words" || name.startsWith("moved")) expect(s).toMatchSnapshot();
          expect(s.width).toBe(1080);
          expect(s.height).toBe(SHARE_SIZES[size].height);
          for (const t of texts(s)) {
            const w = textWidth(t.text, t.font, t.size);
            const left = t.anchor === "end" ? t.x - w : t.anchor === "middle" ? t.x - w / 2 : t.x;
            expect(left >= MARGIN - 1 && left + w <= 1080 - MARGIN + 1).toBe(true);
            expect(t.y <= s.height - SAFE[size].bottom + 1).toBe(true);
          }
          // The full logo lockup signs every card off.
          expect(flat(s.nodes).some((n) => n.kind === "logo")).toBe(true);
          const all = texts(s).map((t) => t.text).join(" ");
          expect(all).not.toContain("Smith");
          expect(all).not.toMatch(/kcal|calorie|protein|body fat|waist|BMI|ideal/i);
        });

  test("tips never get a picture", () => {
    expect(week.cards.find((c) => c.id === "tip")?.share).toBeNull();
  });

  test("a Strava import changes no picture", () => {
    // As Strava imports really are: one exercise with one finished set, and a cardio session with source Strava.
    const strava = days.map((d, i) => ({ ...importedEntry({ source: "Strava", externalId: `s-${i}`, kind: "run", startedAt: Date.parse(`${d}T07:00:00Z`), durationSec: 2400, distanceKm: 8, avgHr: 0, maxHr: 0, calories: 0, steps: 0, elevationGainM: null, title: null }, { id: `s-${i}`, date: d, week: 1 }), importedFrom: "Strava" }));
    const pictures = (cards: { share: StoryShare | null }[]) => cards.flatMap((c) => (c.share ? [c.share] : []));
    const who = { firstName: "Jake Smith", age: 30 };
    expect(pictures(wrappedStory(wrappedStats({ ...monthRows, workouts: [...monthRows.workouts, ...strava] }), who).cards)).toEqual(pictures(wrappedStory(month, who).cards));
    for (const age of [30, 16]) {
      const base = { from: "2026-11-02", to: "2026-11-08", workouts: [lifted("2026-11-02", 100)], earlier: [lifted("2026-10-20", 90)], xp: [{ event_on: "2026-11-02", xp: 50, type: "workout_finished" }], cores: [], who: { firstName: "Sam", age }, streakDays: 4 };
      expect(pictures(weeklyRecap({ ...base, workouts: [...base.workouts, ...strava.slice(1, 8)] }).cards)).toEqual(pictures(weeklyRecap(base).cards));
    }
  });
});
