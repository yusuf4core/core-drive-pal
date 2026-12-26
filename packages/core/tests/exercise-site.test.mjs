// The website's exercise library data (exercise-site.ts): core's public form plus what the site needs to draw it as
// the app does. Same content as the app's sheet, the app's muscle map rule, the app's words, and nothing of a member's.
import { afterEach, describe, expect, it } from "bun:test";
import { customExerciseFromRow } from "../src/custom-exercises.ts";
import { libraryIndex, libraryResultWords, searchText } from "../src/exercise-index.ts";
import { hasPublicPage, publicLibrary } from "../src/exercise-public.ts";
import { exerciseSheet } from "../src/exercise-sheet.ts";
import { siteDisplayName, siteLibrary, siteLibraryJson, siteMapParts, SITE_LIBRARY_VERSION, SITE_MAP_COLOURS } from "../src/exercise-site.ts";
import { RETIRED_SLUGS } from "../src/exercise-slugs.ts";
import { EXERCISES, setCustomExercises } from "../src/exercises.ts";
import { t } from "../src/i18n.ts";
import { contrast, MUSCLE_SHADES, simulateColourBlind } from "../src/muscle-colours.ts";
import { partForRegion } from "../src/muscle-map.ts";
import { MUSCLE_REGIONS } from "../src/muscle-regions.ts";

afterEach(() => setCustomExercises([]));

const lib = siteLibrary();
const own = { id: "11111111-1111-1111-1111-111111111111", name: "Prowler drive", primary_muscles: ["quads", "glutes"], secondary_muscles: ["calves"], equipment: "machine", kind: "weight_reps" };

describe("siteLibrary", () => {
  it("is core's public library, exercise for exercise, with nothing taken away", () => {
    const pub = publicLibrary();
    expect(lib.version).toBe(SITE_LIBRARY_VERSION);
    expect(lib.exercises.length).toBe(190);
    expect(lib.exercises.length).toBe(EXERCISES.filter((e) => hasPublicPage(e.id)).length);
    for (const [i, e] of lib.exercises.entries()) {
      const { displayName, muscleLines, spoken, map, ...rest } = e;
      expect(rest).toEqual(pub.exercises[i]);
    }
    expect(lib.index.map(({ displayName, search, ...rest }) => rest)).toEqual(pub.index);
    expect(lib.filters).toEqual(pub.filters);
    expect(lib.retiredSlugs).toEqual(RETIRED_SLUGS);
  });

  it("refuses to run while a member's own exercises are loaded", () => {
    setCustomExercises([customExerciseFromRow(own)]);
    expect(() => siteLibrary()).toThrow(/made by a member/);
    expect(() => siteLibraryJson()).toThrow(/made by a member/);
  });

  it("gives the app sheet's screen reader labels", () => {
    for (const e of lib.exercises) {
      const sheet = exerciseSheet(e.id);
      expect(e.spoken).toEqual({ figure: sheet.spoken.figure });
    }
  });

  it("writes muscles as today's page does, and tells two exercises with one name apart", () => {
    for (const e of lib.exercises) {
      expect(e.muscleLines.primary).toBe(e.muscles.primary.join(", ") || t("screens:library.id.fullBody"));
      expect(e.muscleLines.also).toBe(e.muscles.secondary.length ? t("screens:library.id.also", { secondary: e.muscles.secondary.join(", ") }) : null);
    }
    expect(siteDisplayName({ name: "Row", countedIn: "Distance" })).toBe("Row for distance");
    expect(siteDisplayName({ name: "Back squat", countedIn: null })).toBe("Back squat");
    const shown = lib.index.map((e) => e.displayName);
    expect(new Set(shown).size).toBe(shown.length);
  });

  it("lights the map by the app's rule (MuscleBody): each region's diagram part, only on the side it is drawn", () => {
    for (const r of MUSCLE_REGIONS) {
      const p = partForRegion(r);
      const sides = p ? (p.side === "both" ? ["front", "back"] : [p.side]) : [];
      expect(siteMapParts([r], [])).toEqual(sides.map((side) => ({ side, part: p.part, level: "primary" })));
    }
    // A part lit as a main muscle stays main when a helper shares it.
    expect(siteMapParts(["front-deltoids"], ["front-deltoids"])).toEqual([{ side: "front", part: "deltoids", level: "primary" }]);
    // Outer hips have no part on the diagram: named only.
    expect(siteMapParts(["abductors"], [])).toEqual([]);
    for (const e of lib.exercises) expect(e.map).toEqual(siteMapParts(e.muscles.map.primary.map((m) => m.region), e.muscles.map.secondary.map((m) => m.region)));
  });

  it("searches on what the app's library searches on", () => {
    const full = new Map(libraryIndex({ own: false }).map((e) => [e.slug, e]));
    for (const e of lib.index) {
      const f = full.get(e.slug);
      expect(e.search.name).toBe(searchText(`${f.name} ${f.countedIn ?? ""}`));
      expect(new Set(e.search.other)).toEqual(new Set([...f.muscleNames, f.equipment.label, f.equipment.id, f.movement.label, f.movement.id].map(searchText)));
    }
  });

  it("uses the app's words and map colours", () => {
    expect(lib.words.libraryTitle).toBe(t("screens:tabs.train.exerciseLibrary"));
    expect(lib.words.search).toBe(t("screens:train.libraryList.search"));
    expect(lib.words.searchHint).toBe(t("screens:train.libraryList.nameMuscleOrEquipment"));
    expect(lib.words.all).toBe(t("screens:train.libraryList.all"));
    expect(lib.words.alternatives).toBe(t("exerciseSheet:headings.alternatives"));
    expect(lib.words.counts.length).toBe(lib.index.length + 1);
    lib.words.counts.forEach((c, n) => expect(c).toBe(libraryResultWords(n).count));
    expect(lib.words.nothing).toBe(libraryResultWords(0).nothing);
    expect(lib.words.clear).toBe(t("screens:train.libraryList.clearSearchAndFilters"));
    expect(lib.words.clear).toBe("Clear search and filters");
    expect(lib.mapColours).toEqual(SITE_MAP_COLOURS);
  });

  it("draws the main muscle stronger than the helpers, both clear of the unworked body, in light and dark", () => {
    for (const s of ["light", "dark"]) {
      const c = lib.mapColours[s];
      // The body and card are the app's.
      expect(c.empty).toBe(MUSCLE_SHADES[s].empty);
      expect(c.surface).toBe(MUSCLE_SHADES[s].surface);
      // The site's purple family: the light accent and the dark mode link colour.
      expect(c.primary).toBe(s === "light" ? "#5802ae" : "#9b5cff");
      expect(contrast(c.primary, c.empty)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.secondary, c.empty)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.primary, c.secondary)).toBeGreaterThanOrEqual(1.5);
      // Helpers are the lighter tint in both modes: higher luminance than the main muscle.
      expect(contrast(c.secondary, "#ffffff")).toBeLessThan(contrast(c.primary, "#ffffff"));
      // Still apart with each form of colour blindness.
      for (const kind of ["protanopia", "deuteranopia", "tritanopia"]) {
        expect(contrast(simulateColourBlind(c.primary, kind), simulateColourBlind(c.secondary, kind))).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it("is plain JSON and the same every time", () => {
    expect(JSON.parse(siteLibraryJson())).toEqual(JSON.parse(JSON.stringify(lib)));
    expect(siteLibraryJson()).toBe(siteLibraryJson());
    expect(siteLibraryJson().endsWith("}\n")).toBe(true);
  });
});
