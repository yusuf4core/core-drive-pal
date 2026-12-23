// The map of suggested routes draws exactly what routeMapLines in core says for the selection, and nothing kept from
// an earlier one: every polyline's key and points come from that one call, so a new choice redraws the chosen line on
// the chosen route. (core/tests/route-suggest-text.test.mjs checks that the keys and points change with the choice.)
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (f: string) => readFileSync(join(import.meta.dir, "../src/components/routes", f), "utf8");
// The real map is in NativeLoops.tsx (react-native-maps); LoopsMap.tsx draws the frame and the outline without it.
const source = read("NativeLoops.tsx");
const frame = read("LoopsMap.tsx");
const flow = read("SuggestRoute.tsx");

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
    expect(frame).toContain("...routeLines.light");
    expect(frame).toContain("...routeLines.dark");
  });

  test("the real screens still draw the real map: the sheet and the live guide are inside RouteMapProvider", () => {
    expect(flow.match(/<RouteMapProvider>/g)).toHaveLength(2);
    expect(flow).toMatch(/<RouteMapProvider>\s*<SuggestRouteContent \{\.\.\.props\} \/>\s*<\/RouteMapProvider>/);
    expect(flow).toMatch(/<RouteMapProvider>\s*<GuideCard .* showsMe \/>\s*<\/RouteMapProvider>/);
    // Wherever one can be drawn, as before: always on iPhone, on Android once a Maps key is set.
    expect(source).toContain('const useMap = Platform.OS === "ios" || services.androidMapsKey !== "";');
    // react-native-maps is reached only from NativeLoops.tsx, so the drawing parts stay free of it.
    for (const f of ["LoopsMap.tsx", "RouteParts.tsx", "SuggestRouteViews.tsx"]) expect(read(f)).not.toMatch(/from "(react-native-maps|\.\/NativeLoops)"/);
  });
});
