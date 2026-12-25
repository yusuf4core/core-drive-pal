// Android has no ActionSheetIOS (calling it is a red box, and a crash in a release build), Alert.prompt does nothing
// there, and an Android alert shows at most 3 buttons, dropping the rest without a word. So: the iOS-only calls live
// in ui/OptionSheet.tsx alone, which gives Android the same choices in our sheet; no alert passes more than 3 buttons;
// and an alert with a Cancel closes on Back or a tap outside, running what Cancel runs.
import { ANDROID_ALERT_MAX_BUTTONS } from "@4core/core/meal-menu";
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const SRC = join(import.meta.dir, "../src");
const HELPER = "ui/OptionSheet.tsx";
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(p) ? [p] : [];
});
const SOURCES = files(SRC).map((p) => ({ path: relative(SRC, p), text: readFileSync(p, "utf8") }));

type Call = { at: string; node: ts.CallExpression; src: ts.SourceFile };
/** Every call whose callee reads `name` (Alert.alert, ActionSheetIOS.showActionSheetWithOptions), with file:line. */
function calls(match: (callee: string) => boolean): Call[] {
  const out: Call[] = [];
  for (const { path, text } of SOURCES) {
    const src = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && match(n.expression.getText(src))) out.push({ at: `${path}:${src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1}`, node: n, src });
      ts.forEachChild(n, visit);
    };
    visit(src);
  }
  return out;
}
/** Identifiers in code, not in comments or strings. */
function uses(name: string): string[] {
  const out: string[] = [];
  for (const { path, text } of SOURCES) {
    const src = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n) && n.text === name) out.push(`${path}:${src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1}`);
      ts.forEachChild(n, visit);
    };
    visit(src);
  }
  return out;
}

describe("iOS-only calls stay in the shared helper", () => {
  test("ActionSheetIOS is used only in ui/OptionSheet.tsx", () => {
    expect(uses("ActionSheetIOS").filter((at) => !at.startsWith(`${HELPER}:`))).toEqual([]);
  });

  test("Alert.prompt is called only in ui/OptionSheet.tsx", () => {
    expect(calls((c) => c === "Alert.prompt").map((c) => c.at).filter((at) => !at.startsWith(`${HELPER}:`))).toEqual([]);
  });

  test("the helper calls each only behind an iOS check, and Android gets the sheet", () => {
    const helper = readFileSync(join(SRC, HELPER), "utf8");
    const sheet = helper.slice(helper.indexOf("export function showOptions"), helper.indexOf("export function askText"));
    expect(sheet.indexOf('if (Platform.OS === "ios")')).toBeLessThan(sheet.indexOf("ActionSheetIOS.showActionSheetWithOptions"));
    expect(sheet).toContain('present({ kind: "options"');
    const ask = helper.slice(helper.indexOf("export function askText"), helper.indexOf("export function OptionSheetHost"));
    expect(ask.indexOf('if (Platform.OS === "ios")')).toBeLessThan(ask.indexOf("Alert.prompt("));
    expect(ask).toContain('present({ kind: "text"');
  });

  test("the host is mounted once, at the root", () => {
    const mounts = SOURCES.filter((s) => s.path !== HELPER && s.text.includes("<OptionSheetHost />")).map((s) => s.path);
    expect(mounts).toEqual(["app/_layout.tsx"]);
  });
});

describe("Android's sheet", () => {
  const helper = readFileSync(join(SRC, HELPER), "utf8");

  test("is the app's Sheet: Back (onRequestClose) and a tap outside close it, and it fades for Reduce Motion", () => {
    const sheet = readFileSync(join(SRC, "ui/Sheet.tsx"), "utf8");
    expect(sheet).toContain("onRequestClose={onClose}");
    expect(sheet).toContain('animationType={still ? "fade" : "slide"}');
    expect(helper).toContain("<Sheet visible onClose={cancel}");
  });

  test("shows every option in its own words, the destructive one in red, then Cancel", () => {
    expect(helper).toContain("request.options.map((o, i) =>");
    expect(helper).toContain('tone={o.destructive ? "danger" : "default"}');
    expect(helper).toContain('<Button label={cancelLabel()} variant="secondary" onPress={cancel} />');
    expect(helper).toContain('t("screens:lib.choose.cancel")');
  });

  test("each choice is a button (or a radio for a picker) named by its label, and focus starts on the first", () => {
    expect(helper).toContain("accessibilityLabel={o.label}");
    expect(helper).toContain('{ accessibilityRole: "button" as const } : radioRole(o.selected)');
    expect(helper).toContain('AccessibilityInfo.sendAccessibilityEvent(ref.current as never, "focus")');
  });

  test("each request is its own sheet, settled once through option-requests.ts", () => {
    expect(helper).toContain("<TextSheet key={shown.id}");
    expect(helper).toContain("<OptionsSheet key={shown.id}");
    expect(helper).toContain("requests.settle(shown.id, then)");
    expect(helper).not.toContain("setShown(null)");
  });

  test("uses theme colours only", () => {
    expect(helper).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});

describe("alerts on Android", () => {
  const alerts = calls((c) => c === "Alert.alert");
  const buttonsOf = (c: Call) => c.node.arguments[2];

  test(`no alert passes more than ${ANDROID_ALERT_MAX_BUTTONS} buttons, or a list that could grow past it`, () => {
    expect(alerts.length).toBeGreaterThan(40);
    const bad = alerts.filter((c) => {
      const b = buttonsOf(c);
      if (!b) return false;
      if (!ts.isArrayLiteralExpression(b)) return true;
      return b.elements.length > ANDROID_ALERT_MAX_BUTTONS || b.elements.some((e) => ts.isSpreadElement(e));
    });
    expect(bad.map((c) => c.at)).toEqual([]);
  });

  // A recovered GPS session needs a choice (Discard, Save or Resume), so Back does not close it.
  const MUST_CHOOSE = ["components/GpsSessionSync.tsx"];

  test("an alert with a Cancel closes on Back or a tap outside, and runs Cancel's action when it does", () => {
    const bad: string[] = [];
    for (const c of alerts) {
      const b = buttonsOf(c);
      if (!b || !ts.isArrayLiteralExpression(b)) continue;
      const cancel = b.elements.find((e) => /style: "cancel"/.test(e.getText(c.src)));
      if (!cancel) continue;
      const options = c.node.arguments[3]?.getText(c.src) ?? "";
      if (!/cancelable: true/.test(options)) {
        if (!MUST_CHOOSE.some((f) => c.at.startsWith(`${f}:`) && /gpsSessionSync\.resume/.test(b.getText(c.src)))) bad.push(`${c.at} not cancelable`);
        continue;
      }
      if (/onPress/.test(cancel.getText(c.src)) && !/onDismiss/.test(options)) bad.push(`${c.at} Cancel runs something, but Back does not`);
    }
    expect(bad).toEqual([]);
  });
});

describe("the reported screens use the helper", () => {
  const read = (p: string) => readFileSync(join(SRC, p), "utf8");

  test("workout, exercise and set options in the logger, and the exercise note", () => {
    const logger = read("app/logger/index.tsx");
    expect(logger.match(/showOptions\(\{/g)?.length).toBe(3);
    expect(logger).toContain("askText({ title: e.name");
  });

  test("Settings pickers (rest, barbell, quiet hours and the rest) list every choice", () => {
    const training = read("app/settings/training.tsx");
    expect(training).toContain("showOptions({ title, options: options.map(");
    expect(training).toContain("prefs.restCompoundSec)}");
    expect(training).toContain("prefs.restIsolationSec)}");
  });

  test("Fuel's meal menu, the profile photo and the Squad menus", () => {
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("showOptions({ title: s.label, options: picks.map((p, i) => ({ label: p.label, onPress: () => choose(i) })) });");
    expect(read("components/fuel/FuelDayScreen.tsx")).toContain("showOptions({ title: s.label, options: picks.map((p, i) => ({ label: p.label, onPress: () => choose(i) })) });");
    expect(read("lib/profile-photo.ts")).toContain("showOptions({");
    expect(read("lib/choose.ts")).toContain("showOptions({");
  });
});
