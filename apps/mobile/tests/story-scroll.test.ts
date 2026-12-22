// A story card taller than its page must scroll. A Pressable wrapped around the card's ScrollView takes every drag as
// a tap (and on the last card a tap closes the story), so the tap target sits inside the ScrollView, around the content,
// and what counts as a tap comes from core (storyTap).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "src", "components", "recap", "StoryViewer.tsx"), "utf8");
const page = src.slice(src.indexOf("function Page("));
const viewer = src.slice(0, src.indexOf("function Page("));
// The card's Pressable, from its opening tag to its style (its last prop).
const pressStart = page.indexOf("<Pressable");
const pressable = page.slice(pressStart, page.indexOf("\n", page.indexOf("style={{", pressStart)));

describe("story card scrolling", () => {
  test("the card's Pressable sits inside its ScrollView, never around it", () => {
    const scrollOpen = page.indexOf("<ScrollView");
    const scrollClose = page.indexOf("</ScrollView>");
    const pressOpen = page.indexOf("<Pressable");
    const pressClose = page.indexOf("</Pressable>");
    for (const i of [scrollOpen, scrollClose, pressOpen, pressClose]) expect(i).toBeGreaterThan(-1);
    expect(scrollOpen).toBeLessThan(pressOpen);
    expect(pressClose).toBeLessThan(scrollClose);
  });

  test("a tap is decided by storyTap, so a drag never advances, goes back or closes", () => {
    expect(page).toContain("storyTap(down.current, up,");
    expect(page).not.toContain("locationX");
  });

  test("an overflowing card shows that more is below, with a still version for Reduce Motion", () => {
    expect(page).toContain("storyMoreBelow(");
    expect(page).toContain("flashScrollIndicators()");
    expect(page).toMatch(/current && overflows && !still/);
  });

  test("the fade is drawn while more of the card is below (V4)", () => {
    expect(page).toContain("const [more, setMore] = useState(false);");
    expect(page).toMatch(/\{more \? \(\s*\/\/[^\n]*\n\s*<View pointerEvents="none"/);
  });

  test("a card that fits does not bounce, so a drag on it moves nothing (V8)", () => {
    expect(page).toContain("alwaysBounceVertical={false}");
    expect(page).not.toContain("alwaysBounceVertical={true}");
  });

  test("the tap target fills a short card, so a tap below its words still counts (V9)", () => {
    expect(page).toContain("contentContainerStyle={{ flexGrow: 1 }}");
    expect(pressable).toContain('style={{ flexGrow: 1, justifyContent: "center"');
  });
});

describe("story card with a screen reader", () => {
  test("a double tap is the card's own action, decided by storyActivation, never a touch that could land on Share", () => {
    expect(pressable).toContain("onAccessibilityTap={onActivate}");
    expect(pressable).toContain('if (name === "activate") onActivate();');
    expect(pressable).toMatch(/android \? \[lastCard \? \{ name: "activate" \}/);
    expect(viewer).toContain("const next = storyActivation(at, total);");
    expect(viewer).toContain("if (next !== null) go(next, true);");
    // Share opens only from its own button.
    expect(src.match(/onPress=\{onShare\}/g)?.length).toBe(1);
    expect(src.match(/setSharing\(x\)/g)?.length).toBe(1);
  });
});
