// Logger small batch 9: the screen only renders the rules in core (logger-small-batch-9.test.mjs there).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");
const logger = src("app/logger/index.tsx");
const switchMove = logger.slice(logger.indexOf("function useViewSwitchMove("), logger.indexOf("function ListView("));
const restMove = logger.slice(logger.indexOf("function useRestBarMove("), logger.indexOf("function useViewSwitchMove("));

describe("2. a switch of view keeps the open exercise in view", () => {
  test("core's rule, once, with no animation, only in a view that opened after a switch", () => {
    expect(switchMove).toContain("const y = viewSwitchScroll({");
    expect(switchMove).toContain("if (y !== null) bounds?.scroll.current?.scrollTo({ y, animated: false });");
    expect(switchMove.match(/scrollTo\(/g)?.length).toBe(1);
    expect(switchMove).toContain("return before !== null && before !== w.view;");
    expect(switchMove).toContain("if (!switched) return;");
    // With the keypad up, after it has closed, as the Up next move.
    expect(switchMove).toContain("const stop = keyboardIsUp() ? afterKeyboardCloses(move) : (move(), () => {});");
    // The rest bar's top while a rest runs, otherwise the foot of what can be seen.
    expect(switchMove).toContain("bottom: bar?.top ?? area.bottom,");
  });

  test("both views use it, and the rest bar's move skips its first run after a switch: one move, never two", () => {
    expect(logger.match(/const switched = useViewSwitchMove\(\{ w, card, cardY \}\);/g)?.length).toBe(2);
    expect(restMove).toContain("const afterSwitch = useRef(switched);");
    expect(restMove).toContain("if (!restKey || skip) return;");
  });
});

describe("4. best-lift lines on screen group thousands; share cards do not change", () => {
  test("the summary, History and a Squad post use prOnScreen", () => {
    for (const path of ["app/logger/index.tsx", "app/workout/[id].tsx", "app/squad/post/[id].tsx"]) {
      const s = src(path);
      expect(s).toContain("prOnScreen(");
      expect(s).not.toContain("prInUnit(");
    }
  });

  test("share cards still use prInUnit", () => {
    const cards = readFileSync(join(import.meta.dir, "../../../packages/core/src/share-cards.ts"), "utf8");
    expect(cards).toContain("prs: w.prs.map((p) => prInUnit(p, units.weight)),");
  });
});
