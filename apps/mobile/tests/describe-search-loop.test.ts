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
    expect(describeSrc).toContain('describeSearchStep(from) === "back" ? router.back() : router.push({ pathname: "/log/food", params: { meal, q: said, from: "describe" } })');
    expect(describeSrc).toContain("onPress={() => search(m.said)}");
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
    expect(foodSrc).toContain('<Button label={tx("screens:log.food.quickAdd")} variant="secondary" onPress={onQuickAdd} />');
  });

  test("late Open Food Facts rows go under the rows already shown", () => {
    expect(foodSrc).toContain("addLateResults(q, ours, fresh(off))");
    expect(foodSrc).not.toContain("rankFoodsByName(q, [...ours, ...fresh(off)])");
  });

  test("every answer is read by readDescribeReply, and a support reply stays on Describe with its message", () => {
    expect(describeSrc).toContain("const view = readDescribeReply(r);");
    expect(describeSrc).toContain("if (!view.support) show();");
    expect(describeSrc).toContain("{support ? <SupportReply support={support} /> : null}");
    expect(describeSrc).toContain("const subtitle = describeSubtitle(kind, left);");
    // No answer's `left` reaches state without the check.
    expect(describeSrc).not.toMatch(/setLeft\(r\.left\)/);
    expect(describeSrc).not.toContain("aiUsesLeftText(");
  });

  test("a refusal goes through describeRefusalText, with the server's words only through memberMessage", () => {
    expect(describeSrc).toContain('toast(describeRefusalText(code, kind, code ? memberMessage(e, "") : null), "error");');
  });
});
