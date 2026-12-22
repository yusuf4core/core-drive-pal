// The map of suggested routes draws exactly what routeMapLines in core says for the selection, and nothing kept from
// an earlier one: every polyline's key and points come from that one call, so a new choice redraws the chosen line on
// the chosen route. (core/tests/route-suggest-text.test.mjs checks that the keys and points change with the choice.)
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(import.meta.dir, "../src/components/routes/LoopsMap.tsx"), "utf8");

describe("the route map's lines", () => {
  test("there is one Polyline, drawn from routeMapLines with its key and points", () => {
    expect(source.match(/<Polyline\b/g)).toHaveLength(1);
    expect(source).toContain("const drawn = routeMapLines(loops, selected);");
    expect(source).toContain('<Polyline key={line.key} coordinates={coords(line.points)} strokeColor={colours[line.role]} strokeWidth={WIDTH[line.role]}');
  });

  test("nothing about the lines is memoised or held between renders", () => {
    for (const hook of ["useMemo", "useRef", "useState", "useCallback", "memo("]) expect(source.includes(hook)).toBe(false);
  });

  test("the map itself is drawn afresh for each selection", () => {
    expect(source).toContain("key={`map-${selected}`}");
  });

  test("the start pin and the numbers are keyed on the selection too", () => {
    expect(source).toContain("key={`start-${selected}`}");
    expect(source).toContain("key={`n-${i}-${selected}`}");
  });

  test("colours come from the routeLines token, in both themes", () => {
    expect(source).toContain("...routeLines.light");
    expect(source).toContain("...routeLines.dark");
  });
});
