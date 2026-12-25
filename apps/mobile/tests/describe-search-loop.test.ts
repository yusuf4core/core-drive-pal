// Describe a meal and food search open each other: the rules are describeFromSearch and describeSearchStep in core
// (tested there). These checks keep the screens on them: one of each sheet, never a loop that spends a use each time,
// no offer offline, and a support reply shown on Describe with its message, never "Nothing matched".
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");

describe("Describe a meal and food search", () => {
  const describeSrc = read("app/log/describe.tsx");
  const foodSrc = read("app/log/food.tsx");

  test("Describe's Search goes back when food search opened it, else opens search marked as from Describe", () => {
    expect(describeSrc).toContain("const from = openedFrom(params.from);");
    expect(describeSrc).toContain('if (describeSearchStep(from) !== "back") return router.push({ pathname: "/log/food", params: { meal, q: said, from: "describe" } });');
    expect(describeSrc).toContain("onPress={() => search(m.said)}");
  });

  test("going back to the search that opened it, Describe first marks that search as described", () => {
    // The search below then shows the Quick add line, not Describe a meal for the same words (round 3).
    // It also sets the search to the food it could not find (round 4), so Quick add carries that food's name, not the meal.
    const mark = 'if (below?.name === "log/food") navigation.dispatch({ ...CommonActions.setParams(describedSearchParams(said)), source: below.key });';
    expect(describeSrc).toContain("const below = state ? state.routes[state.index - 1] : undefined;");
    expect(describeSrc).toContain(mark);
    expect(describeSrc.indexOf(mark)).toBeLessThan(describeSrc.indexOf("router.back();", describeSrc.indexOf(mark)));
    expect(describeSrc.match(/router\.back\(\)/g)?.length).toBe(1);
    // The search sheet reads `from` from its params on every render, so the mark takes effect on return.
    expect(foodSrc).toContain('from={openedFrom(params.from) === "describe" ? "describe" : null}');
    // And it takes the new query when `q` changes, not only the first one.
    expect(foodSrc).toContain('initial={params.q ?? ""}');
    expect(foodSrc).toContain("useEffect(() => setQuery(initial), [initial]);");
    // The only push to food search is the one above.
    expect(describeSrc.match(/pathname: "\/log\/food"/g)?.length).toBe(1);
  });

  test("food search opens Describe marked as from search, and offers it only by describeFromSearch", () => {
    expect(foodSrc).toContain("/log/describe?kind=meal&meal=${meal}&from=search&text=${encodeURIComponent(query.trim())}");
    expect(foodSrc.match(/\/log\/describe/g)?.length).toBe(1);
    expect(foodSrc).toContain("online: online && remote.reached, from });");
    expect(foodSrc).toContain('from={openedFrom(params.from) === "describe" ? "describe" : null}');
  });

  test("opened from Describe, an empty search says it is not in the database and offers Quick add", () => {
    expect(foodSrc).toContain('tx("fuel:foodSearch.notInDatabase")');
    expect(foodSrc).toContain('<Button label={tx("screens:log.food.quickAdd")} variant="secondary" onPress={() => onQuickAdd(quickAddStartName(query))} />');
    // The words searched for become Quick add's starting name.
    expect(foodSrc).toContain("<QuickAddTab meal={meal} initialName={quickName} />");
    expect(foodSrc).toContain('useState({ name: initialName, kcal: "", protein: "", carbs: "", fat: "" })');
  });

  test("while a support reply shows, Find is the secondary button, not the one filled button", () => {
    expect(describeSrc).toContain('variant={support ? "secondary" : "primary"} loading={busy} onPress={find}');
  });

  test("late Open Food Facts rows go under the rows already shown", () => {
    expect(foodSrc).toContain("addLateResults(q, ours, fresh(off))");
    expect(foodSrc).not.toContain("rankFoodsByName(q, [...ours, ...fresh(off)])");
  });

  test("every answer is read by readDescribeReply, and a support reply stays on Describe with its message", () => {
    expect(describeSrc).toContain("const view = readDescribeReply(r);");
    expect(describeSrc).toContain("if (!view.support) show();");
    expect(describeSrc).toContain("{support ? <SupportReply support={support} /> : null}");
    // While a support reply shows, no line about logging a meal (fuel, describe and badges follow-ups).
    expect(describeSrc).toContain("const subtitle = describeSubtitle(kind, left, support !== null);");
    // No answer's `left` reaches state without the check.
    expect(describeSrc).not.toMatch(/setLeft\(r\.left\)/);
    expect(describeSrc).not.toContain("aiUsesLeftText(");
  });

  test("a refusal goes through describeRefusalText, with the server's words only through memberMessage", () => {
    expect(describeSrc).toContain('toast(describeRefusalText(code, kind, code ? memberMessage(e, "") : null), "error");');
  });
});

describe("Body metrics: a chart waits for a second reading", () => {
  test("the metric's own note (tape for waist) shows only with a chart; one reading shows the one-more line", () => {
    const body = read("app/body/index.tsx");
    expect(body).toContain("const chart = trendChartView(trend.points.length);");
    expect(body).toContain('{chart.kind === "wait" ? <Text tone="muted">{chart.line}</Text> : null}');
    expect(body).toContain('{chart.kind === "chart" ? <Text variant="caption" tone="muted">{metricNote(shown)}</Text> : null}');
    expect(body.match(/metricNote\(shown\)/g)?.length).toBe(1);
    // Today's Body card is weight only: the scales note, with its chart only.
    expect(read("components/today/BodyCards.tsx")).toContain('{trend.points.length > 1 ? <Text variant="caption" tone="muted">{SCALES_VARY()}</Text> : null}');
  });
});
