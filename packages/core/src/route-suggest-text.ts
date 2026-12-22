// The words for route suggestions (packages/core/languages/en-GB/routes.json), worked out here so screens only render
// them. Kept apart from route-suggest.ts, which the routes edge function bundles.
import { formatNumber, t } from "./i18n.ts";
import { METRES_PER, type DistanceUnit } from "./gps-run.ts";
import type { RouteLoop } from "./route-suggest.ts";

export type RouteProblem = "signed-out" | "bad-request" | "cap" | "slow" | "unavailable" | "too-big" | "none" | "offline";

/** "5.2 km" or "3.1 mi": one decimal place, whole numbers without one. */
export function routeDistance(distanceM: number, unit: DistanceUnit): string {
  const value = Math.round((distanceM / METRES_PER[unit]) * 10) / 10;
  return `${formatNumber(value, { maximumFractionDigits: 1 })} ${unit}`;
}

/** How far from the asked distance: within 2% is right on it. */
export function closenessText(loop: Pick<RouteLoop, "offByShare">): string {
  const percent = Math.round(Math.abs(loop.offByShare) * 100);
  if (percent <= 2) return t("routes:loops.spotOn");
  return t(loop.offByShare > 0 ? "routes:loops.longer" : "routes:loops.shorter", { percent });
}

/** What the loop is mostly on. */
export function surfaceText(loop: Pick<RouteLoop, "pathShare">): string {
  if (loop.pathShare >= 0.6) return t("routes:loops.paths");
  if (loop.pathShare <= 0.25) return t("routes:loops.roads");
  return t("routes:loops.mixed");
}

export type LoopRow = { id: string; name: string; distance: string; closeness: string; surface: string; label: string };

/** One row per loop, in the order offered: "Route 1", "5.2 km", "4% longer", "Mostly paths". */
export function loopRows(loops: readonly Pick<RouteLoop, "id" | "distanceM" | "offByShare" | "pathShare">[], unit: DistanceUnit): LoopRow[] {
  return loops.map((loop, i) => {
    const name = t("routes:loops.name", { n: i + 1 });
    const distance = routeDistance(loop.distanceM, unit);
    const closeness = closenessText(loop);
    const surface = surfaceText(loop);
    return { id: loop.id, name, distance, closeness, surface, label: t("routes:loops.rowLabel", { name, distance, closeness, surface }) };
  });
}

/** The heading and line for a state with no loops to show. */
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

/** Whether trying again with the same distance could help (otherwise the member picks another distance). */
export const retrySameDistance = (problem: RouteProblem) => problem === "unavailable" || problem === "offline" || problem === "signed-out" || problem === "bad-request";
