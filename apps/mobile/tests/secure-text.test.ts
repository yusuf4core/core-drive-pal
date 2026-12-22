import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { armSecure, secureChange, secureKey, secureSelection, type Guard } from "../src/ui/secure-text";

const PW = "abcdefghij";

type Event = { key: string; atEnd?: boolean } | { change: string } | { select: [number, number]; length: number };

/** Runs events through the rule as TextField does, returning the texts the caller was handed. */
function run(guard: Guard, events: Event[]): string[] {
  const handed: string[] = [];
  for (const e of events) {
    if ("key" in e) guard = secureKey(guard, e.key, e.atEnd ?? true);
    else if ("select" in e) guard = secureSelection(guard, { start: e.select[0], end: e.select[1] }, e.length);
    else {
      const r = secureChange(guard, e.change);
      guard = r.guard;
      handed.push(r.text);
    }
  }
  return handed;
}
const last = (xs: string[]) => xs[xs.length - 1];

describe("the wipe is put back", () => {
  test("show, hide, type: key q, then “”, then “q” gives the whole password with q added", () => {
    expect(run(armSecure(PW), [{ key: "q" }, { change: "" }, { change: "q" }])).toEqual(["", PW + "q"]);
  });

  test("it fires once: the next keystroke is ordinary", () => {
    expect(run(armSecure(PW), [{ key: "q" }, { change: "" }, { change: "q" }, { key: "r" }, { change: PW + "qr" }])).toEqual(["", PW + "q", PW + "qr"]);
  });

  test("a one-character key that is not ASCII counts as one", () => {
    expect(last(run(armSecure(PW), [{ key: "é" }, { change: "" }, { change: "é" }]))).toBe(PW + "é");
  });
});

describe("everything else passes through what iOS sent", () => {
  test("backspace empties the field, and a letter typed after it stays on its own, however soon", () => {
    expect(run(armSecure(PW), [{ key: "Backspace" }, { change: "" }, { key: "x" }, { change: "x" }])).toEqual(["", "x"]);
  });

  test("select all, delete, type", () => {
    expect(run(armSecure(PW), [{ key: "Backspace", atEnd: false }, { change: "" }, { key: "x" }, { change: "x" }])).toEqual(["", "x"]);
  });

  test("select all, type a letter: only that letter", () => {
    expect(run(armSecure(PW), [{ key: "x", atEnd: false }, { change: "" }, { change: "x" }])).toEqual(["", "x"]);
    expect(run(armSecure(PW), [{ key: "x", atEnd: false }, { change: "x" }])).toEqual(["x"]);
  });

  test("the clear button: a change with no key", () => {
    expect(run(armSecure(PW), [{ change: "" }, { key: "x" }, { change: "x" }])).toEqual(["", "x"]);
  });

  test("a password manager clearing then filling, with no key", () => {
    expect(run(armSecure(PW), [{ change: "" }, { change: "Fill-in-pass-1" }])).toEqual(["", "Fill-in-pass-1"]);
  });

  test("paste sends no key press, so it replaces as iOS sends it", () => {
    expect(run(armSecure(PW), [{ change: "Pasted-password-1" }])).toEqual(["Pasted-password-1"]);
  });

  test("the suggested strong password: a key longer than one character", () => {
    expect(run(armSecure(PW), [{ key: "xYz4-abQ9-kLm2-pRs7" }, { change: "" }, { change: "xYz4-abQ9-kLm2-pRs7" }])).toEqual(["", "xYz4-abQ9-kLm2-pRs7"]);
  });

  test("a second empty change stops the guard (fail safe): nothing is put back", () => {
    expect(run(armSecure(PW), [{ key: "q" }, { change: "" }, { change: "" }, { change: "q" }])).toEqual(["", "", "q"]);
  });

  test("after the empty change, anything but the key pressed passes through", () => {
    expect(run(armSecure(PW), [{ key: "q" }, { change: "" }, { change: "w" }])).toEqual(["", "w"]);
  });

  test("a first change that is not empty disarms it", () => {
    expect(run(armSecure(PW), [{ key: "q" }, { change: PW + "q" }, { key: "r" }, { change: "" }, { change: "r" }])).toEqual([PW + "q", "", "r"]);
  });

  test("two key presses before any change disarm it", () => {
    expect(run(armSecure(PW), [{ key: "q" }, { key: "w" }, { change: "" }, { change: "w" }])).toEqual(["", "w"]);
  });

  test("Enter disarms it", () => {
    expect(run(armSecure(PW), [{ key: "Enter" }, { change: "" }, { change: "q" }])).toEqual(["", "q"]);
  });

  test("nothing is armed for an empty or one-character password", () => {
    expect(armSecure("")).toBeNull();
    expect(armSecure(undefined)).toBeNull();
    expect(armSecure("a")).toBeNull();
    expect(run(armSecure("a"), [{ key: "a" }, { change: "" }, { change: "a" }])).toEqual(["", "a"]);
  });

  test("not armed: every change passes through", () => {
    expect(run(null, [{ key: "q" }, { change: "" }, { change: "q" }])).toEqual(["", "q"]);
  });
});

const field = () => readFileSync(resolve(import.meta.dir, "../src/ui/TextField.tsx"), "utf8");

describe("the cases seen in review", () => {
  const P = "abcdefghijq";

  test("hidden, Select All, then a letter gives only the letter, whatever iOS sends", () => {
    expect(last(run(armSecure(P), [{ select: [0, 11], length: 11 }, { key: "z", atEnd: false }, { change: "" }, { change: "z" }]))).toBe("z");
    expect(run(armSecure(P), [{ select: [0, 11], length: 11 }, { key: "z", atEnd: false }, { change: "z" }])).toEqual(["z"]);
  });

  test("a selection disarms at once, even if the key press reads the caret wrongly", () => {
    expect(last(run(armSecure(P), [{ select: [0, 11], length: 11 }, { key: "z" }, { change: "" }, { change: "z" }]))).toBe("z");
  });

  test("the caret after iOS empties the field (0 of 0) keeps it armed", () => {
    expect(last(run(armSecure(P), [{ key: "z" }, { change: "" }, { select: [0, 0], length: 0 }, { change: "z" }]))).toBe(P + "z");
  });

  test("measured against what iOS sent, not the value a render behind", () => {
    expect(field()).toContain("nativeText.current = text;");
  });

  test("a caret at the end keeps it armed", () => {
    expect(last(run(armSecure(P), [{ select: [11, 11], length: 11 }, { key: "z" }, { change: "" }, { change: "z" }]))).toBe(P + "z");
  });

  test("shown, Select All, then a letter: TextField does not guard a shown password, so only the letter", () => {
    expect(run(null, [{ select: [0, 11], length: 11 }, { key: "z", atEnd: false }, { change: "z" }])).toEqual(["z"]);
  });

  test("hide, then type, keeps the text (armed on hiding while focused)", () => {
    expect(last(run(armSecure(P), [{ key: "z" }, { change: "" }, { change: "z" }]))).toBe(P + "z");
  });

  test("hide, blur, focus, type: the guard is off, so iOS's wipe passes through as sent", () => {
    // Blur disarms and focus does not arm, so TextField runs these with no guard.
    expect(run(null, [{ select: [11, 11], length: 11 }, { key: "z" }, { change: "" }, { change: "z" }])).toEqual(["", "z"]);
  });

  test("sign-in retry: after a wrong password, tap back in and retype: only the new password", () => {
    const retyped = [{ key: "n" }, { change: "" }, { change: "n" }, { key: "e" }, { change: "ne" }, { key: "w" }, { change: "new" }] as Event[];
    expect(last(run(null, retyped))).toBe("new");
  });

  test("a caret in the middle disarms it", () => {
    expect(last(run(armSecure(P), [{ select: [4, 4], length: 11 }, { key: "z" }, { change: "" }, { change: "z" }]))).toBe("z");
    expect(last(run(armSecure(P), [{ key: "z", atEnd: false }, { change: "" }, { change: "z" }]))).toBe("z");
  });

  test("the key is counted by code points: a character outside the basic plane is one, two letters are not", () => {
    expect(last(run(armSecure(P), [{ key: "\u{1D49C}" }, { change: "" }, { change: "\u{1D49C}" }]))).toBe(P + "\u{1D49C}");
    expect(last(run(armSecure(P), [{ key: "ab" }, { change: "" }, { change: "ab" }]))).toBe("ab");
  });

  test("Select All, delete, then type gives only the letter", () => {
    expect(run(armSecure(P), [{ select: [0, 11], length: 11 }, { key: "Backspace", atEnd: false }, { change: "" }, { select: [0, 0], length: 0 }, { key: "z" }, { change: "z" }])).toEqual(["", "z"]);
  });

  test("a single letter with no empty change first is never treated as a wipe", () => {
    expect(run(armSecure(P), [{ key: "z" }, { change: "z" }])).toEqual(["z"]);
  });
});

describe("where TextField uses it", () => {
  const field = readFileSync(resolve(import.meta.dir, "../src/ui/TextField.tsx"), "utf8");

  test("only a password field, only on iOS, only while hidden", () => {
    expect(field).toContain('const guarded = password && Platform.OS === "ios" && !shown;');
  });

  test("the caller is handed the guarded text, and nothing is guarded otherwise", () => {
    expect(field).toContain("if (guarded) ({ text: next, guard: secureGuard.current } = secureChange(secureGuard.current, text));");
    expect(field).toContain("else secureGuard.current = null;");
    expect(field).toMatch(/onChangeText\?\.\(next\);/);
    expect(field).not.toMatch(/onChangeText\?\.\(text\)/);
  });

  test("armed only on hiding while focused, never on focus; showing or leaving disarms it", () => {
    expect(field.match(/armSecure\(/g)?.length).toBe(1);
    expect(field).not.toMatch(/onFocus=\{\(e\) => \{[^}]*armSecure/);
    expect(field).toContain('secureGuard.current = password && Platform.OS === "ios" && shown && focused ? armSecure(rest.value) : null;');
    expect(field).toMatch(/onBlur=\{\(e\) => \{\s*secureGuard\.current = null;/);
  });

  test("a selection that is not a caret at the end disarms it", () => {
    expect(field).toContain("secureGuard.current = secureSelection(secureGuard.current, e.nativeEvent.selection, nativeText.current.length);");
  });

  test("key presses are read only while guarded, with the caret position", () => {
    expect(field).toContain("secureGuard.current = guarded ? secureKey(secureGuard.current, e.nativeEvent.key, atEnd) : null;");
    expect(field).toContain("const atEnd = start === end && end === nativeText.current.length;");
  });
});
