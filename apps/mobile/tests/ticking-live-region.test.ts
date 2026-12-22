// A live region re-reads its text every time it changes. On a clock that is every second: TalkBack talks over the
// member for the whole rest and the whole session (audit finding A-023). Clocks get accessibilityRole="timer" and a
// label in words, read when focused; the moments worth saying go through ui/spoken-cue.tsx.
//
// This is a heuristic on the source, kept small, with two rules:
// 1. No element with accessibilityLiveRegion may show anything worked out from a clock (the identifiers below are the
//    ones that tick in this app).
// 2. In a screen that ticks (it runs setInterval), a live region is only allowed if it is listed below with why: a
//    helper such as the run screen's big(value, …) hides the clock behind a parameter that rule 1 cannot see.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
/** The one live region allowed near a clock: its text changes only at the rest timer's moments. */
const SPOKEN_CUE = "src/ui/spoken-cue.tsx";
const TICKING =
  /formatClock|formatDuration|togetherClock|movingSec|restRemainingSec|restElapsedSec|activeSetElapsedSec|elapsedSec|timerSeconds|sharedRestLeft|resendSecondsLeft|Date\.now\(\)|\bnow\b|Math\.floor\(\w+ \/ 60\)/;
/** Live regions in ticking screens that change on an event, not on the clock. Matched on the element's source. */
const EVENT_REGIONS: Array<{ file: string; shows: RegExp; why: string }> = [
  { file: "src/app/run/index.tsx", shows: /\{status\.shown\}/, why: "Recording or Paused (runStatusLine): changes on status only" },
  { file: "src/components/EmailCodeForm.tsx", shows: /\{note\}/, why: "“New code sent”: set once on resend" },
];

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

/** Live regions that break either rule in one file's source. */
function offences(file: string, src: string): string[] {
  const ticks = /setInterval\(/.test(src);
  const found: string[] = [];
  for (const m of src.matchAll(/accessibilityLiveRegion=/g)) {
    const el = elementAt(src, m.index!);
    const allowed = EVENT_REGIONS.some((r) => r.file === file && r.shows.test(el));
    if (TICKING.test(el) || (ticks && !allowed)) found.push(`${file}:${src.slice(0, m.index).split("\n").length}`);
  }
  return found;
}

describe("clocks are never live regions", () => {
  test("no element that shows a ticking time sets accessibilityLiveRegion", () => {
    expect(sources.flatMap((f) => offences(f, readFileSync(join(root, f), "utf8")))).toEqual([]);
  });

  test("the scan catches the shapes it is for", () => {
    const rest = `<View accessibilityLiveRegion="polite" style={{}}>\n  <Text>{formatClock(left)}</Text>\n</View>`;
    expect(offences("x.tsx", rest)).toHaveLength(1);
    const strip = `<Text variant="label" accessibilityLiveRegion="polite">{tx("rest", { value: Math.floor(rest / 60) })}</Text>`;
    expect(offences("x.tsx", strip)).toHaveLength(1);
    const still = `<Text accessibilityLiveRegion="polite">{note}</Text>\n<Text>{formatClock(left)}</Text>`;
    expect(offences("x.tsx", still)).toEqual([]);
  });

  test("a live region on the GPS run figures or the indoor together clock fails", () => {
    const run = readFileSync(join(root, "src/app/run/index.tsx"), "utf8");
    const big = run.replace('<View style={{ alignItems: "center" }} accessible', '<View style={{ alignItems: "center" }} accessibilityLiveRegion="polite" accessible');
    expect(big).not.toBe(run);
    expect(offences("src/app/run/index.tsx", big)).toHaveLength(1);
    const indoor = readFileSync(join(root, "src/app/together/indoor.tsx"), "utf8");
    const clock = indoor.replace('<Text variant="display" align="center" style={{ fontSize: 64 }}', '<Text variant="display" align="center" style={{ fontSize: 64 }} accessibilityLiveRegion="polite"');
    expect(clock).not.toBe(indoor);
    expect(offences("src/app/together/indoor.tsx", clock)).toHaveLength(1);
  });

  test("the rest bar, the session timer and the together strip read as timers", () => {
    for (const f of ["src/app/logger/index.tsx", "src/app/timer/[dayId].tsx", "src/components/together/TogetherStrip.tsx"]) {
      const src = readFileSync(join(root, f), "utf8");
      expect(src.includes("accessibilityLiveRegion")).toBe(false);
      expect(src.includes('accessibilityRole="timer"')).toBe(true);
    }
  });
});
