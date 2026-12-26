// The website's exercise library data (app.4corefuel.com/exercises/), as one plain JSON-safe object: core's public form
// (publicLibrary) plus what the website needs to draw it the way the app does: the screen reader labels the app's sheet
// gives, the muscle map's parts and colours (the app's MuscleBody rule), search text, and the interface words the app's
// library also shows. A script writes it into apps/site, and the site's build reads only that file, so web and app
// never differ. Pure, and refuses to run while any member's own exercises are loaded. Explicit .ts imports, for Deno.
import { locale, t } from "./i18n.ts";
import { filterName, libraryIndex, libraryResultWords, searchText, type LibraryFilterName } from "./exercise-index.ts";
import { publicLibrary, type PublicExercise, type PublicIndexEntry, type PublicLibrary } from "./exercise-public.ts";
import { APPROVED_FIGURES, exerciseSheet, type FigureRegistry } from "./exercise-sheet.ts";
import { RETIRED_SLUGS } from "./exercise-slugs.ts";
import { customExercises } from "./exercises.ts";
import { MUSCLE_SHADES } from "./muscle-colours.ts";
import { partForRegion, type DiagramPart } from "./muscle-map.ts";
import type { MuscleRegion } from "./muscle-regions.ts";

/** Bumped when the shape of the file changes, so an old file is never read as a new one. */
export const SITE_LIBRARY_VERSION = 1;

/** One part of the body diagram to light, on the side it is drawn: the same rule as the app's MuscleBody. */
export type SiteMapPart = { side: "front" | "back"; part: DiagramPart; level: "primary" | "secondary" };

export type SiteExercise = PublicExercise & {
  /** The name to show where two exercises share one (Row for distance, Row for calories). */
  displayName: string;
  /** Today's page's muscle lines: “Chest” and “Also: Triceps, Front shoulders”. */
  muscleLines: { primary: string; also: string | null };
  /** The app sheet's screen reader labels for the stills. The muscle names are written out beside the map, so the map is not spoken. */
  spoken: { figure: Record<"start" | "middle" | "end", string> };
  /** Body diagram parts to light. A region the diagram cannot draw (outer hips) is in the names only. */
  map: SiteMapPart[];
};

export type SiteIndexEntry = PublicIndexEntry & {
  displayName: string;
  /** Search text, as filterLibrary reads it (searchText): the name, then everything else it matches on. */
  search: { name: string; other: string[] };
};

export type SiteLibrary = {
  version: number;
  exercises: SiteExercise[];
  index: SiteIndexEntry[];
  filters: PublicLibrary["filters"];
  /** Retired slug to the slug that replaced it: these addresses redirect, never show a new page. */
  retiredSlugs: Record<string, string>;
  /** The muscle map's colours (SITE_MAP_COLOURS): the main muscles the strong purple, helpers a lighter tint, in both modes. */
  mapColours: Record<"light" | "dark", { primary: string; secondary: string; empty: string; surface: string }>;
  /** Interface words the app's library and sheet also show, from the language files. */
  words: {
    libraryTitle: string;
    search: string;
    searchHint: string;
    all: string;
    filters: Record<LibraryFilterName, string>;
    /** Over the results: counts[n] for n results (counts[0] is null, `nothing` shows instead). */
    counts: Array<string | null>;
    nothing: string;
    /** The button that empties the search and every filter. */
    clear: string;
    fullBody: string;
    /** The sheet's Alternatives heading. */
    alternatives: string;
  };
};

/**
 * The website's muscle map colours. The body and card are the app's (muscle-colours.ts); the lit muscles are the site's
 * purple family, so the main muscle is the strong purple and helpers a lighter tint in light and dark alike. Each is at
 * least 3:1 against the unworked body, and the two at least 1.5:1 apart (tests/exercise-site.test.mjs).
 */
export const SITE_MAP_COLOURS: SiteLibrary["mapColours"] = {
  light: { primary: "#5802ae", secondary: "#9b5cff", empty: MUSCLE_SHADES.light.empty, surface: MUSCLE_SHADES.light.surface },
  dark: { primary: "#9b5cff", secondary: "#d9c2ff", empty: MUSCLE_SHADES.dark.empty, surface: MUSCLE_SHADES.dark.surface },
};

/** The name shown where two exercises share one: “Row for distance”. */
export function siteDisplayName(e: { name: string; countedIn: string | null }): string {
  return e.countedIn ? t("exerciseSheet:seo.counted", { name: e.name, counted: e.countedIn.toLocaleLowerCase(locale()) }) : e.name;
}

/** The parts to light for a set of regions, by the app's rule: a part drawn on one side lights only there. */
export function siteMapParts(primary: readonly MuscleRegion[], secondary: readonly MuscleRegion[]): SiteMapPart[] {
  const out: SiteMapPart[] = [];
  const add = (region: MuscleRegion, level: SiteMapPart["level"]) => {
    const p = partForRegion(region);
    if (!p) return;
    for (const side of ["front", "back"] as const) {
      if (p.side !== "both" && p.side !== side) continue;
      // A part already lit as a main muscle stays main.
      if (out.some((o) => o.side === side && o.part === p.part)) continue;
      out.push({ side, part: p.part, level });
    }
  };
  for (const r of primary) add(r, "primary");
  for (const r of secondary) add(r, "secondary");
  return out;
}

/**
 * The whole website library. Throws while a member's own exercises are loaded: the website is built with no member,
 * so nothing of a member's can reach the file (publicLibrary already drops own exercises; this makes it impossible).
 */
export function siteLibrary(figures: FigureRegistry = APPROVED_FIGURES): SiteLibrary {
  if (customExercises().length > 0) throw new Error("siteLibrary: exercises made by a member are loaded. Build the website with none.");
  const lib = publicLibrary(figures);
  const full = new Map(libraryIndex({ own: false }).map((e) => [e.slug, e]));
  const exercises = lib.exercises.map((e): SiteExercise => {
    const sheet = exerciseSheet(e.id);
    if (!sheet) throw new Error(`siteLibrary: no sheet for ${e.id}`);
    return {
      ...e,
      displayName: siteDisplayName(e),
      muscleLines: {
        primary: e.muscles.primary.join(", ") || t("screens:library.id.fullBody"),
        also: e.muscles.secondary.length ? t("screens:library.id.also", { secondary: e.muscles.secondary.join(", ") }) : null,
      },
      spoken: { figure: sheet.spoken.figure },
      map: siteMapParts(e.muscles.map.primary.map((m) => m.region), e.muscles.map.secondary.map((m) => m.region)),
    };
  });
  const index = lib.index.map((e): SiteIndexEntry => {
    const f = full.get(e.slug);
    if (!f) throw new Error(`siteLibrary: ${e.slug} is not in the library index`);
    return {
      ...e,
      displayName: siteDisplayName(e),
      search: {
        name: searchText([e.name, e.countedIn ?? ""].join(" ")),
        other: [...new Set([...f.muscleNames, f.equipment.label, f.equipment.id, f.movement.label, f.movement.id].map(searchText))],
      },
    };
  });
  return {
    version: SITE_LIBRARY_VERSION,
    exercises,
    index,
    filters: lib.filters,
    retiredSlugs: { ...RETIRED_SLUGS },
    mapColours: { light: { ...SITE_MAP_COLOURS.light }, dark: { ...SITE_MAP_COLOURS.dark } },
    words: {
      libraryTitle: t("screens:tabs.train.exerciseLibrary"),
      search: t("screens:train.libraryList.search"),
      searchHint: t("screens:train.libraryList.nameMuscleOrEquipment"),
      all: t("screens:train.libraryList.all"),
      filters: { muscle: filterName("muscle"), equipment: filterName("equipment"), movement: filterName("movement"), difficulty: filterName("difficulty") },
      counts: Array.from({ length: index.length + 1 }, (_, n) => libraryResultWords(n).count),
      nothing: libraryResultWords(0).nothing ?? "",
      clear: t("screens:train.libraryList.clearSearchAndFilters"),
      fullBody: t("screens:library.id.fullBody"),
      alternatives: t("exerciseSheet:headings.alternatives"),
    },
  };
}

/** The data file's text: stable key order as built, two-space JSON, one final newline. */
export function siteLibraryJson(figures: FigureRegistry = APPROVED_FIGURES): string {
  return `${JSON.stringify(siteLibrary(figures), null, 2)}\n`;
}
