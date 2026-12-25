// The exercise figures are painted from tools/muscle-map.json. It must always be what the app's own muscle map says
// (regions, names, shapes, colours, and each exercise's primary and secondary muscles), so the two cannot drift.
import { expect, test } from "bun:test";
import { join } from "node:path";

test("the exercise figures and the app's muscle map share regions, shapes and colours", () => {
  const r = Bun.spawnSync([process.execPath, join(import.meta.dir, "../muscle_map_export.ts"), "--check"]);
  expect(r.stderr.toString()).toBe("");
  expect(r.exitCode).toBe(0);
});

test("primary is the stronger highlight and secondary the lighter one, in light and dark", () => {
  const r = Bun.spawnSync(["python3", join(import.meta.dir, "test_figure_colours.py")]);
  expect(r.stderr.toString()).toBe("");
  expect(r.exitCode).toBe(0);
});
