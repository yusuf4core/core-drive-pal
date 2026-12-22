import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { armSecure, secureChange, secureKey, type Guard } from "../src/ui/secure-text";

const PW = "abcdefghij";

type Event = { key: string; atEnd?: boolean } | { change: string };

/** Runs events through the rule as TextField does, returning the texts the caller was handed. */
function run(guard: Guard, events: Event[]): string[] {
  const handed: string[] = [];
  for (const e of events) {
    if ("key" in e) guard = secureKey(guard, e.key, e.atEnd ?? true);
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

  test("armed on focus while hidden and on hiding while focused; showing or leaving disarms it", () => {
    expect(field).toContain("if (guarded) secureGuard.current = armSecure(rest.value);");
    expect(field).toContain('secureGuard.current = password && Platform.OS === "ios" && shown && focused ? armSecure(rest.value) : null;');
    expect(field).toMatch(/onBlur=\{\(e\) => \{\s*secureGuard\.current = null;/);
  });

  test("key presses are read only while guarded, with the caret position", () => {
    expect(field).toContain("secureGuard.current = guarded ? secureKey(secureGuard.current, e.nativeEvent.key, atEnd) : null;");
    expect(field).toContain("const atEnd = start === end && end === (rest.value ?? \"\").length;");
  });
});
