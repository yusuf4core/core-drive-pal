import { describe, expect, test } from "bun:test";
import { keepOnSecure, restoreSecureText, WIPE_GAP_MS, type Kept } from "../src/ui/secure-text";

const PW = "abcdefghij";

/** Runs changes through the rule as TextField does, returning what the caller was handed each time. */
function run(kept: Kept, changes: Array<[string, number]>): string[] {
  const handed: string[] = [];
  for (const [text, at] of changes) {
    const r = restoreSecureText(kept, text, at);
    kept = r.kept;
    handed.push(r.text);
  }
  return handed;
}

describe("keepOnSecure", () => {
  test("keeps the text, or nothing when the field is empty", () => {
    expect(keepOnSecure(PW)).toEqual({ text: PW, emptiedAt: null });
    expect(keepOnSecure("")).toBeNull();
    expect(keepOnSecure(undefined)).toBeNull();
  });
});

describe("restoreSecureText", () => {
  test("show, hide, type: iOS sends “” then “q” from one keystroke, and the password is kept with q added", () => {
    expect(run(keepOnSecure(PW), [["", 1000], ["q", 1001]]).at(-1)).toBe(PW + "q");
  });

  test("the same wipe sent as one change is kept too", () => {
    expect(run(keepOnSecure(PW), [["q", 1000]])).toEqual([PW + "q"]);
  });

  test("an ordinary keystroke is taken as it is", () => {
    expect(run(keepOnSecure(PW), [[PW + "q", 1000], [PW + "qr", 1100]])).toEqual([PW + "q", PW + "qr"]);
  });

  test("backspace empties the field, and a letter typed later starts a new password", () => {
    expect(run(keepOnSecure(PW), [["", 1000], ["x", 1000 + WIPE_GAP_MS + 500]])).toEqual(["", "x"]);
  });

  test("paste, password autofill and a suggested strong password replace the field", () => {
    expect(run(keepOnSecure(PW), [["Pasted-password-1", 1000]])).toEqual(["Pasted-password-1"]);
    expect(run(keepOnSecure(PW), [["", 1000], ["xYz4-abQ9-kLm2-pRs7", 1001]])).toEqual(["", "xYz4-abQ9-kLm2-pRs7"]);
  });

  test("nothing kept: every change is taken as it is", () => {
    expect(run(null, [["", 1000], ["q", 1001]])).toEqual(["", "q"]);
  });

  test("once used, nothing is kept for the next keystroke", () => {
    expect(run(keepOnSecure(PW), [["", 1000], ["q", 1001], ["r", 1002]])).toEqual(["", PW + "q", "r"]);
  });

  test("one character that is not ASCII counts as one", () => {
    expect(run(keepOnSecure(PW), [["é", 1000]])).toEqual([PW + "é"]);
  });
});
