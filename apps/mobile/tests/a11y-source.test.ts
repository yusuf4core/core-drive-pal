// Accessibility rules that live in which token, role or prop a screen uses, not in a pure function, so they are checked
// on the source. Each test names the files it reads: it covers those, not the whole app.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../src", path), "utf8");

describe("fills and marks under white use accent or accentMark", () => {
  test("log/confirm.tsx: the ticked checkbox has an accent fill and an accentMark ring", () => {
    expect(read("app/log/confirm.tsx")).toContain('borderColor: on ? c.accentMark : c.borderStrong, backgroundColor: on ? c.accent : "transparent"');
  });

  test("ui/ListGroup.tsx: the switch track is accentMark", () => {
    expect(read("ui/ListGroup.tsx")).toMatch(/<Switch[^>]*trackColor=\{\{ true: c\.accentMark \}\}/);
  });

  test("selection borders are accentMark: Chip, OptionCard, PillRow and NumberPills", () => {
    expect(read("ui/Chip.tsx")).toContain('borderColor: selected ? c.accentMark : "transparent"');
    expect(read("components/onboarding/parts.tsx").match(/borderColor: selected \? c\.accentMark : c\.border/g)?.length).toBe(3);
  });

  test("these files fill no switch track or background with accentText", () => {
    const files = ["app/log/confirm.tsx", "ui/ListGroup.tsx", "components/onboarding/parts.tsx", "ui/Chip.tsx"];
    const bad = files.filter((f) => /trackColor=\{\{[^}]*c\.accentText|backgroundColor:[^,}]*c\.accentText/.test(read(f)));
    expect(bad).toEqual([]);
  });
});

describe("roles", () => {
  test("ListRow radios say checked, not selected", () => {
    expect(read("ui/ListGroup.tsx")).toContain("choice ? { checked: selected, disabled }");
  });

  test("the share sheets' size and style are labelled choices", () => {
    for (const f of ["components/recap/StoryShareSheet.tsx", "app/share/league.tsx", "app/share/together.tsx", "app/share/one-on-one.tsx", "app/share/[id].tsx"]) {
      const src = read(f);
      expect([f, src.match(/role="choice" accessibilityLabel=\{t\("screens:ui\.access\.share(Size|Style)"\)\}/g)?.length]).toEqual([f, 2]);
    }
  });
});

describe("field errors", () => {
  const field = read("ui/TextField.tsx");

  test("a field with an error has no hint, and its red line is hidden from screen readers", () => {
    expect(field).toContain("accessibilityHint={error ? undefined : (accessibilityHint ?? hint)}");
    expect(field).toMatch(/tone="danger" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"/);
  });

  test("the error is in the field's spoken label", () => {
    expect(field).toContain('accessibilityLabel={error ? t("screens:ui.access.fieldWithError", { name, error }) : name}');
  });

  test("a hidden password keeps what was typed: on hiding, on focus, and on the first change after", () => {
    expect(field).toContain("if (guard && shown) kept.current = keepOnSecure(rest.value);");
    expect(field).toContain("if (guard && !shown) kept.current = keepOnSecure(rest.value);");
    expect(field).toContain("if (guard) ({ text: next, kept: kept.current } = restoreSecureText(kept.current, text, Date.now()));");
  });

  test("errors not under one field use ErrorText", () => {
    for (const f of ["app/(auth)/sign-in.tsx", "app/(auth)/forgot-password.tsx", "components/EmailCodeForm.tsx", "components/onboarding/steps.tsx"]) {
      expect([f, read(f).includes("<ErrorText")]).toEqual([f, true]);
      expect([f, /accessibilityRole="alert"/.test(read(f))]).toEqual([f, false]);
    }
  });

  test("every form raises a submit counter and passes it to its errors", () => {
    const forms: Array<[string, RegExp, RegExp]> = [
      ["components/onboarding/steps.tsx", /setAttempt\(\(n\) => n \+ 1\)/, /error=\{errors\.password\} attempt=\{attempt\}/],
      ["app/(auth)/index.tsx", /setAttempt\(\(n\) => n \+ 1\);\s*const verdict = checkBodyStats/, /attempt=\{attempt\}/],
      ["app/reset-password.tsx", /setAttempt\(\(n\) => n \+ 1\)/, /attempt=\{attempt\}/],
      ["app/log/water.tsx", /setTried\(\(n\) => n \+ 1\)/, /attempt=\{tried\}/],
      ["app/log/food.tsx", /setTried\(\(n\) => n \+ 1\)/, /<ErrorText attempt=\{tried\}/],
      ["app/log/scan.tsx", /setTried\(\(n\) => n \+ 1\)/, /error=\{energyError\} attempt=\{tried\}/],
      ["app/log/activity.tsx", /setTried\(\(n\) => n \+ 1\)/, /<ErrorText attempt=\{tried\}/],
    ];
    const missing = forms.filter(([f, raise, pass]) => !raise.test(read(f)) || !pass.test(read(f))).map(([f]) => f);
    expect(missing).toEqual([]);
  });

  test("Scan's energy error waits for a Save, not a keystroke in the name", () => {
    const src = read("app/log/scan.tsx");
    expect(src).toContain("const energyError = energyTried && !food ?");
    expect(src).toContain("setEnergyTried(!food && !!form.name.trim());");
  });
});
