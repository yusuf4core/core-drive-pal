// The intervals timer is a proposal behind FEATURES.cardioIntervals, off. Off, the app must behave exactly as without
// it: no Intervals timer tile on + Log, the planned session keeps Start timer and Record run as they were, a past
// workout shows no zones card, and the route itself sends anyone who reaches it home. Each way in is checked to sit
// behind the flag, so turning it off really turns all of it off.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES } from "../src/lib/features";

const src = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");

describe("intervals timer flag", () => {
  test("is off", () => {
    expect(FEATURES.cardioIntervals).toBe(false);
  });

  test("the route redirects home while off, before anything else runs", () => {
    const route = src("src/app/intervals/index.tsx");
    expect(route).toMatch(/export default function IntervalsScreen\(\) \{\n  if \(!FEATURES\.cardioIntervals\) return <Redirect href="\/" \/>;/);
  });

  test("+ Log shows the tile only with the flag on", () => {
    const log = src("src/app/log/index.tsx");
    const lines = log.split("\n").filter((l) => l.includes("/intervals") || l.includes("intervals:"));
    expect(lines.length).toBe(1);
    expect(lines[0]).toMatch(/^\s*\{FEATURES\.cardioIntervals \? <Tile .* : null\}$/);
  });

  test("a planned session changes only with the flag on", () => {
    const session = src("src/app/session/[dayId].tsx");
    expect(session).toContain("const intervals = FEATURES.cardioIntervals && ");
    // Every use of the timer is behind `intervals`, and with it false the original Start timer button is kept.
    const uses = session.split("\n").filter((l) => l.includes("openIntervals") && !l.includes("const openIntervals"));
    expect(uses.length).toBe(2);
    for (const l of uses) expect(l).toMatch(/\{?intervals \? |<Button label=\{tx\("intervals:entry\.startPlanned"\)\}/);
    expect(session).toMatch(/\{intervals \? \(\n\s*<Button label=\{tx\("intervals:entry\.startPlanned"\)\}[^\n]*\n\s*\) : \(\n\s*<Button label=\{tx\("screens:session\.dayId\.startTimer"\)\}/);
    expect(session).toContain('{intervals ? <Button label={tx("intervals:entry.usePlanned")}');
  });

  test("a past workout shows zones only with the flag on", () => {
    const workout = src("src/app/workout/[id].tsx");
    expect(workout).toContain("const zones = FEATURES.cardioIntervals ? zoneRows(w.cardio) : null;");
    expect(workout.split("\n").filter((l) => l.includes("<ZonesCard")).every((l) => l.includes("{zones ?"))).toBe(true);
  });

  test("nothing else in the app opens it", () => {
    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
    const root = join(import.meta.dir, "..", "src");
    const allowed = ["app/intervals/index.tsx", "app/dev/intervals.tsx", "app/log/index.tsx", "app/session/[dayId].tsx", "app/_layout.tsx"];
    const openers = walk(root).filter((f) => /\.tsx?$/.test(f) && /["'`]\/intervals["'`?]/.test(readFileSync(f, "utf8"))).map((f) => f.slice(root.length + 1));
    for (const f of openers) expect(allowed).toContain(f);
  });
});
