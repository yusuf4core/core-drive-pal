// The words for route suggestions (packages/core/languages/en-GB/routes.json), worked out here so screens only render
// them. Kept apart from route-suggest.ts, which the routes edge function bundles. Whole sentences with {{slots}}.
import { formatNumber, t } from "./i18n.ts";
import { METRES_PER, type DistanceUnit } from "./gps-run.ts";
import { ROUTE_GRID_M, type RouteLoop } from "./route-suggest.ts";

export type RouteProblem = "signed-out" | "bad-request" | "cap" | "slow" | "unavailable" | "too-big" | "none" | "offline";
export type RouteLocationAccess = "granted" | "ask" | "denied" | "off";

/** "5.2 km" or "3.1 mi": one decimal place, whole numbers without one. */
export function routeDistance(distanceM: number, unit: DistanceUnit): string {
  const value = Math.round((distanceM / METRES_PER[unit]) * 10) / 10;
  return t(unit === "mi" ? "routes:distance.mi" : "routes:distance.km", { value: formatNumber(value, { maximumFractionDigits: 1 }) });
}

/** A short distance: metres to the nearest 10 under 1 km ("320 m"), otherwise as routeDistance. Miles never under 0.1. */
export function routeShortDistance(distanceM: number, unit: DistanceUnit): string {
  if (unit === "km" && distanceM < 995) return t("routes:distance.m", { value: formatNumber(Math.max(10, Math.round(distanceM / 10) * 10)) });
  return routeDistance(unit === "mi" ? Math.max(distanceM, 0.1 * METRES_PER.mi) : distanceM, unit);
}

/** The privacy line, with the rounding in the member's unit. */
export const privacyLine = (unit: DistanceUnit) => t("routes:sheet.privacy", { distance: routeShortDistance(ROUTE_GRID_M, unit) });

/** The chosen route on the start screen, one line: "5.2 km route, starts 320 m from you". */
export function chosenLine(o: { distanceM: number; toStartM: number }, unit: DistanceUnit): string {
  const distance = routeDistance(o.distanceM, unit);
  if (o.toStartM < 50) return t("routes:entry.chosenHere", { distance });
  return t("routes:entry.chosen", { distance, start: routeShortDistance(o.toStartM, unit) });
}

/** How far from the asked distance: within 2% is right on it. */
export function closenessText(loop: Pick<RouteLoop, "offByShare">): string {
  const percent = Math.round(Math.abs(loop.offByShare) * 100);
  if (percent <= 2) return t("routes:loops.spotOn");
  return t(loop.offByShare > 0 ? "routes:loops.longer" : "routes:loops.shorter", { percent });
}

/** What the route is mostly on. */
export function surfaceText(loop: Pick<RouteLoop, "pathShare">): string {
  if (loop.pathShare >= 0.6) return t("routes:loops.paths");
  if (loop.pathShare <= 0.25) return t("routes:loops.roads");
  return t("routes:loops.mixed");
}

export type LoopRow = { id: string; name: string; title: string; detail: string; label: string };

/** One row per route, in the order offered: "Route 1 · 5.2 km", "4% longer. Mostly paths", and a screen reader label. */
export function loopRows(loops: readonly Pick<RouteLoop, "id" | "distanceM" | "offByShare" | "pathShare">[], unit: DistanceUnit): LoopRow[] {
  return loops.map((loop, i) => {
    const name = t("routes:loops.name", { n: i + 1 });
    const distance = routeDistance(loop.distanceM, unit);
    const closeness = closenessText(loop);
    const surface = surfaceText(loop);
    return {
      id: loop.id,
      name,
      title: t("routes:loops.rowTitle", { name, distance }),
      detail: t("routes:loops.rowDetail", { closeness, surface }),
      label: t("routes:loops.rowLabel", { name, distance, closeness, surface }),
    };
  });
}

/** Said once when the routes arrive, after the heading: which route is selected and what it is. */
export function routesFoundSpoken(rows: readonly LoopRow[], selected: number): string {
  const row = rows[selected] ?? rows[0];
  return row ? t("routes:loops.spokenSelected", { label: row.label }) : "";
}

/** The map's spoken label: the routes are numbered on it as in the list, and which one is highlighted. */
export const mapLabel = (rows: readonly LoopRow[], selected: number) => t("routes:loops.mapLabel", { name: (rows[selected] ?? rows[0])?.name ?? "" });

/** The heading and line for a state with no routes to show. */
export function problemText(problem: RouteProblem): { title: string; body: string } {
  switch (problem) {
    case "none":
      return { title: t("routes:empty.title"), body: t("routes:empty.body") };
    case "offline":
      return { title: t("routes:offline.title"), body: t("routes:offline.body") };
    case "slow":
      return { title: t("routes:error.slow.title"), body: t("routes:error.slow.body") };
    case "cap":
      return { title: t("routes:error.cap.title"), body: t("routes:error.cap.body") };
    case "too-big":
      return { title: t("routes:error.tooBig.title"), body: t("routes:error.tooBig.body") };
    default:
      return { title: t("routes:error.unavailable.title"), body: t("routes:error.unavailable.body") };
  }
}

/**
 * The way on from a problem, matching its words: try the same distance again (a passing fault), pick another distance
 * (no route, or too many paths), or only close (today's limit, or too many tries: “wait a minute”).
 */
export function problemAction(problem: RouteProblem): "retry" | "otherDistance" | "close" {
  if (problem === "cap" || problem === "slow") return "close";
  if (problem === "none" || problem === "too-big") return "otherDistance";
  return "retry";
}

/** The heading and line when location stops a suggestion, and whether Open Settings is the way on. */
export function locationText(access: Exclude<RouteLocationAccess, "granted">): { title: string; body: string; settings: boolean } {
  if (access === "ask") return { title: t("routes:location.notYet"), body: t("routes:location.notYetBody"), settings: false };
  return { title: access === "off" ? t("routes:location.servicesOff") : t("routes:location.title"), body: t("routes:location.body"), settings: true };
}

/**
 * Whether the run start screen shows Suggest a route. Not until location access is known, and not while it has never
 * been asked: it is asked only when the first session starts, so the entry would lead nowhere.
 */
export const routeEntryShows = (access: RouteLocationAccess | null) => access !== null && access !== "ask";
