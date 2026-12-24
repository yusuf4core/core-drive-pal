// Route suggestions, through the routes edge function (supabase/functions/routes). The start is rounded here, on the
// phone, before it is sent (and again on the server), so the precise position never leaves the phone. Nothing is
// saved to the account. Rules: packages/core/src/route-suggest.ts.
import { roundStart, type LatLng, type RouteActivity, type RouteLoop } from "@4core/core/route-suggest";
import type { Db } from "./client";

export type RouteRefusal = "signed-out" | "bad-request" | "cap" | "slow" | "unavailable" | "too-big" | "none";
export type RouteSuggestions = { loops: RouteLoop[]; attribution: string };

/** Why there are no loops: a limit, no loop near the start, or the service being down. */
export class RoutesRefused extends Error {
  constructor(readonly code: RouteRefusal) {
    super(code);
  }
}

type Reply = { ok: true; loops: RouteLoop[]; attribution: string } | { ok: false; code: RouteRefusal };

/** The body the function receives: only the activity, the distance and the rounded start. */
export function routesBody(ask: { activity: RouteActivity; distanceM: number; start: LatLng }) {
  return { activity: ask.activity, distanceM: Math.round(ask.distanceM), start: roundStart(ask.start) };
}

/** Up to three loops of about `distanceM` near `start`. Throws RoutesRefused when there are none to show. */
export async function suggestRoutes(db: Db, ask: { activity: RouteActivity; distanceM: number; start: LatLng }): Promise<RouteSuggestions> {
  const { data, error } = await db.functions.invoke<Reply>("routes", { body: routesBody(ask) });
  if (error || !data) {
    const status = (error as { context?: { status?: number } } | null)?.context?.status;
    throw new RoutesRefused(status === 401 ? "signed-out" : "unavailable");
  }
  if (data.ok === false) throw new RoutesRefused(data.code);
  return { loops: data.loops, attribution: data.attribution };
}
