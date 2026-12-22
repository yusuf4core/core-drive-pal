// When an error is spoken, and which one (src/ui/announcer.ts): not mid-typing, at once on a button press, blur or
// Return, again on every submit, only the first of several, never after the field has gone.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createAnnouncer, firstError, TYPING_PAUSE_MS, type AnnounceState } from "../src/ui/announcer";

function setup(withFocus = false) {
  const said: string[] = [];
  const focused: number[] = [];
  let now = 0;
  let timers: Array<{ at: number; fn: () => void; id: number }> = [];
  let next = 1;
  const a = createAnnouncer(
    (m) => said.push(m),
    {
      set: (fn, ms) => {
        const id = next++;
        timers.push({ at: now + ms, fn, id });
        return id;
      },
      clear: (id) => {
        timers = timers.filter((t) => t.id !== id);
      },
    },
    { focus: withFocus ? () => focused.push(now) : undefined },
  );
  const wait = (ms: number) => {
    now += ms;
    const due = timers.filter((t) => t.at <= now);
    timers = timers.filter((t) => t.at > now);
    for (const t of due) t.fn();
  };
  const u = (s: AnnounceState) => a.update(s);
  return { a, u, said, focused, wait, pending: () => timers.length };
}

const LOW = "Enter a weight from 30 to 300 kg.";

describe("typing", () => {
  test("typing 120 does not say “too low” at 12", () => {
    const { u, said, wait } = setup();
    u({ message: null, focused: true, input: "" });
    u({ message: LOW, focused: true, input: "1" });
    wait(400);
    u({ message: LOW, focused: true, input: "12" });
    wait(400);
    u({ message: null, focused: true, input: "120" });
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([]);
  });

  test("a pause in typing says it once, and each keystroke starts the wait again", () => {
    const { u, said, wait } = setup();
    u({ message: null, focused: true, input: "" });
    u({ message: LOW, focused: true, input: "1" });
    wait(TYPING_PAUSE_MS - 100);
    u({ message: LOW, focused: true, input: "12" });
    wait(TYPING_PAUSE_MS - 100);
    expect(said).toEqual([]);
    wait(100);
    expect(said).toEqual([LOW]);
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([LOW]);
  });

  test("leaving the field says a waiting error at once", () => {
    const { u, said } = setup();
    u({ message: null, focused: true, input: "" });
    u({ message: LOW, focused: true, input: "12" });
    expect(said).toEqual([]);
    u({ message: LOW, focused: false, input: "12" });
    expect(said).toEqual([LOW]);
  });

  test("Return (flush) says a waiting error at once, before any pause, and only once", () => {
    const { a, u, said, wait } = setup();
    u({ message: null, focused: true, input: "" });
    u({ message: LOW, focused: true, input: "12" });
    a.flush();
    expect(said).toEqual([LOW]);
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([LOW]);
  });

  test("flush with nothing waiting says nothing", () => {
    const { a, said } = setup();
    a.flush();
    expect(said).toEqual([]);
  });
});

describe("submit", () => {
  test("an error from a button press, with the field still focused, is said at once", () => {
    const { u, said } = setup();
    u({ message: null, focused: true, input: "12", attempt: 0 });
    // The member typed 12, waited, then pressed Add: the error appears with no keystroke.
    u({ message: LOW, focused: true, input: "12", attempt: 0 });
    expect(said).toEqual([LOW]);
  });

  test("a new attempt says the same error again at once, focused or not", () => {
    const { u, said } = setup();
    u({ message: null, focused: true, input: "12", attempt: 0 });
    u({ message: LOW, focused: true, input: "12", attempt: 1 });
    u({ message: LOW, focused: true, input: "12", attempt: 2 });
    expect(said).toEqual([LOW, LOW]);
  });

  test("on a submit, a field that can take screen reader focus moves it there instead of speaking", () => {
    const { u, said, focused } = setup(true);
    u({ message: null, focused: false, input: "", attempt: 0 });
    u({ message: LOW, focused: false, input: "", attempt: 1 });
    expect(focused.length).toBe(1);
    expect(said).toEqual([]);
  });

  test("on a submit, a field that already has focus says its error instead (Return on that field)", () => {
    const { u, said, focused } = setup(true);
    u({ message: null, focused: true, input: "12", attempt: 0 });
    u({ message: LOW, focused: true, input: "12", attempt: 1 });
    expect(focused).toEqual([]);
    expect(said).toEqual([LOW]);
  });

  test("an error set without focus (on Next) is said at once", () => {
    const { u, said } = setup();
    u({ message: "Add your birthday." });
    expect(said).toEqual(["Add your birthday."]);
  });

  test("the same error is not said twice without a new attempt", () => {
    const { u, said } = setup();
    u({ message: LOW, focused: false, input: "12", attempt: 1 });
    u({ message: LOW, focused: false, input: "12", attempt: 1 });
    expect(said).toEqual([LOW]);
  });

  test("an error that clears and comes back is said again (a server error cleared on submit)", () => {
    const { u, said } = setup();
    u({ message: "Wrong email or password." });
    u({ message: null });
    u({ message: "Wrong email or password." });
    expect(said).toEqual(["Wrong email or password.", "Wrong email or password."]);
  });
});

describe("mount", () => {
  test("a field that mounts with an error does not move screen reader focus", () => {
    const { u, said, focused } = setup(true);
    u({ message: LOW, focused: false, input: "", attempt: 3 });
    expect(focused).toEqual([]);
    expect(said).toEqual([LOW]);
  });

  test("a field that mounts focused with an error says it at once, not after a typing pause", () => {
    const { u, said } = setup();
    u({ message: LOW, focused: true, input: "12" });
    expect(said).toEqual([LOW]);
  });
});

describe("several errors", () => {
  test("firstError picks the first field on screen with an error", () => {
    expect(firstError([null, "Enter an email.", "At least 8 characters."])).toBe(1);
    expect(firstError(["", undefined, false])).toBe(-1);
  });

  test("on sign-up with three errors only the first is said; the others stay quiet until they change", () => {
    const errors = ["Add your first name.", "Enter an email.", "At least 8 characters."];
    const fields = [setup(), setup(), setup()];
    const first = firstError(errors);
    fields.forEach((f, i) => f.u({ message: null, attempt: 0 }));
    fields.forEach((f, i) => f.u({ message: errors[i], attempt: 1, quiet: i !== first }));
    expect(fields.map((f) => f.said.length)).toEqual([1, 0, 0]);
    // The member fixes the name: the email error is now first, but it waits for the next Continue.
    fields[1]!.u({ message: errors[1], attempt: 1, quiet: false });
    expect(fields[1]!.said).toEqual([]);
    fields[1]!.u({ message: errors[1], attempt: 2, quiet: false });
    expect(fields[1]!.said).toEqual([errors[1]]);
  });
});

describe("unmount", () => {
  test("nothing is said after the field has gone", () => {
    const { a, u, said, wait, pending } = setup();
    u({ message: null, focused: true, input: "" });
    u({ message: LOW, focused: true, input: "12" });
    a.dispose();
    expect(pending()).toBe(0);
    wait(TYPING_PAUSE_MS * 2);
    expect(said).toEqual([]);
  });

  test("useAnnounce disposes the announcer on unmount, and SpokenCue clears its timers", () => {
    // The hooks need React Native to run, so this checks their source.
    const announce = readFileSync(resolve(import.meta.dir, "../src/ui/announce.tsx"), "utf8");
    expect(announce).toContain("useEffect(() => () => announcer.dispose(), [announcer]);");
    const cue = readFileSync(resolve(import.meta.dir, "../src/ui/spoken-cue.tsx"), "utf8");
    expect(cue).toMatch(/return \(\) => \{\s*clearTimeout\(show\);\s*clearTimeout\(clear\);/);
  });

  test("every error said gets a new cue id, so the same words are said again", () => {
    const announce = readFileSync(resolve(import.meta.dir, "../src/ui/announce.tsx"), "utf8");
    expect(announce).toContain("setCue((last) => ({ text: words, id: (last?.id ?? 0) + 1 }))");
  });
});
