// A live region re-reads its text every time it changes. On a clock that is every second: TalkBack talks over the
// member for the whole rest and the whole session (audit finding A-023). Clocks get accessibilityRole="timer" and a
// label in words, read when focused; the moments worth saying go through ui/spoken-cue.tsx.
//
// This scan finds every element with accessibilityLiveRegion and fails if anything inside it is worked out from a
// clock. It is a heuristic on the source, kept small: the identifiers below are the ones that tick in this app.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
/** The one live region allowed near a clock: its text changes only at the rest timer's moments. */
const SPOKEN_CUE = "src/ui/spoken-cue.tsx";
const TICKING = /formatClock|restRemainingSec|restElapsedSec|activeSetElapsedSec|elapsedSec|timerSeconds|sharedRestLeft|resendSecondsLeft|Date\.now\(\)|\bnow\b|Math\.floor\(\w+ \/ 60\)/;

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const sources = files("src").filter((f) => /\.tsx$/.test(f) && f !== SPOKEN_CUE);

/** The JSX element that carries the attribute at `at`: from its opening tag to its closing tag (or `/>`). */
function elementAt(src: string, at: number): string {
  const open = src.lastIndexOf("<", at);
  const name = /^<([\w.]+)/.exec(src.slice(open))?.[1] ?? "";
  let depth = 0;
  const tag = new RegExp(`<${name.replace(".", "\\.")}[\\s>]|</${name.replace(".", "\\.")}>|/>`, "g");
  tag.lastIndex = open;
  for (let m = tag.exec(src); m; m = tag.exec(src)) {
    if (m[0] === "/>") {
      // Closes the opening tag itself only when no `>` came between: a self-closing element.
      if (depth === 1 && !src.slice(open, m.index).includes(">")) return src.slice(open, m.index + 2);
      continue;
    }
    if (m[0].startsWith("</")) depth--;
    else depth++;
    if (depth === 0) return src.slice(open, m.index + m[0].length);
  }
  return src.slice(open);
}

function tickingLiveRegions(): string[] {
  const found: string[] = [];
  for (const f of sources) {
    const src = readFileSync(join(root, f), "utf8");
    for (const m of src.matchAll(/accessibilityLiveRegion=/g)) {
      const el = elementAt(src, m.index!);
      if (TICKING.test(el)) found.push(`${f}:${src.slice(0, m.index).split("\n").length}`);
    }
  }
  return found;
}

describe("clocks are never live regions", () => {
  test("no element that shows a ticking time sets accessibilityLiveRegion", () => {
    expect(tickingLiveRegions()).toEqual([]);
  });

  test("the scan catches the shapes it is for", () => {
    const rest = `<View accessibilityLiveRegion="polite" style={{}}>\n  <Text>{formatClock(left)}</Text>\n</View>`;
    expect(TICKING.test(elementAt(rest, rest.indexOf("accessibilityLiveRegion")))).toBe(true);
    const strip = `<Text variant="label" accessibilityLiveRegion="polite">{tx("rest", { value: Math.floor(rest / 60) })}</Text>`;
    expect(TICKING.test(elementAt(strip, strip.indexOf("accessibilityLiveRegion")))).toBe(true);
    const still = `<Text accessibilityLiveRegion="polite">{note}</Text>\n<Text>{formatClock(left)}</Text>`;
    expect(TICKING.test(elementAt(still, still.indexOf("accessibilityLiveRegion")))).toBe(false);
  });

  test("the rest bar, the session timer and the together strip read as timers", () => {
    for (const f of ["src/app/logger/index.tsx", "src/app/timer/[dayId].tsx", "src/components/together/TogetherStrip.tsx"]) {
      const src = readFileSync(join(root, f), "utf8");
      expect(src.includes("accessibilityLiveRegion")).toBe(false);
      expect(src.includes('accessibilityRole="timer"')).toBe(true);
    }
  });
});
