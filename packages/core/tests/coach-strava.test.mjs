import { describe, expect, it } from "bun:test";
import { PROVIDER_SOURCE, PRIVATE_SOURCES } from "../src/activity-sources.ts";
import { coachMaySee } from "../src/coach.ts";

// Strava's API Agreement: a member's Strava data is never sent to an AI provider. The coach edge function drops a
// workout when coachMaySee(workouts.imported_from) is false. Imports save imported_from as the activity's source
// (supabase/functions/_shared/health-import.ts), and the column only takes 'Strava', 'Google Health' or
// 'Health Connect' (migration 20261223100000_health_imports.sql), so the check must match the stored value.
describe("the coach never sees a Strava workout", () => {
  it("as stored: imported_from is the Strava source, capital S", () => {
    expect(PROVIDER_SOURCE.strava).toBe("Strava");
    expect(coachMaySee(PROVIDER_SOURCE.strava)).toBe(false);
    expect(coachMaySee("Strava")).toBe(false);
  });

  it("whatever the case", () => {
    for (const v of ["strava", "STRAVA", "Strava"]) expect(coachMaySee(v)).toBe(false);
  });

  it("every private source is kept from the coach", () => {
    for (const s of PRIVATE_SOURCES) expect(coachMaySee(s)).toBe(false);
  });

  it("the member's own workouts and other connected apps still reach it", () => {
    expect(coachMaySee(null)).toBe(true);
    expect(coachMaySee(undefined)).toBe(true);
    expect(coachMaySee(PROVIDER_SOURCE.google_health)).toBe(true);
    expect(coachMaySee(PROVIDER_SOURCE.health_connect)).toBe(true);
  });
});
