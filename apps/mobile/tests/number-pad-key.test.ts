// Every KeyboardScroll keeps the end of the form clear of a number pad's floating Return key (iOS 26 on), and
// changes nothing anywhere else.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "src", "ui/keyboard.tsx"), "utf8");
const scroll = src.slice(src.indexOf("export function KeyboardScroll"), src.indexOf("function contentGap"));
const hook = src.slice(src.indexOf("function useFloatingReturnRoom"), src.indexOf("/** Whether the keyboard is up"));

describe("number pad floating key", () => {
  test("every keyboard scroll view takes its gap and room from the rule in core", () => {
    expect(scroll).toContain("bottomOffset={room.gap} extraKeyboardSpace={room.extra}");
    expect(hook).toContain("keep(keyboardRoom({ base: KEYBOARD_GAP, keyboardType: e.type, floatingReturn: true, returnKeyType: returnKeyOf(field), toFormEnd: endY - (fieldY + fieldHeight), maxGap: keyboardMaxGap(");
    // Props passed by a screen still win, as before.
    expect(scroll.indexOf("{...props}")).toBeGreaterThan(scroll.indexOf("extraKeyboardSpace={room.extra}"));
  });

  test("the end of the form is measured in the content, not on screen, so a scroll under way cannot skew it", () => {
    expect(hook).toContain("getInnerViewRef");
    expect(hook).toContain("field.measureLayout(content as never");
    expect(hook).toContain("end.measureLayout(content as never");
  });

  test("the form-end marker takes no space, exists only where the key floats, and measures again when the form moves", () => {
    expect(scroll).toContain("{numberPadHasReturn ? <View ref={formEnd} collapsable={false} pointerEvents=\"none\" onLayout={onFormResize} style={{ height: 0, marginTop: -contentGap(props.contentContainerStyle) }} /> : null}");
  });

  test("nothing changes before iOS 26, on Android, or for text keyboards", () => {
    expect(src).toContain("numberPadHasReturn = Platform.OS === \"ios\" && parseInt(String(Platform.Version), 10) >= 26");
    expect(hook).toContain("if (!numberPadHasReturn) return;");
    expect(hook).toContain("up.current = hasFloatingReturn(e.type, true) ? e : null;");
    expect(hook).toContain("else {\n        cancelAnimationFrame(frame);\n        keep(NO_ROOM);");
    expect(src).toContain("const NO_ROOM = { gap: KEYBOARD_GAP, extra: 0 };");
    expect(hook).toContain("useState<KeyboardRoom>(NO_ROOM)");
  });

  test("a number pad field with no Return key (the sign-up code boxes) keeps the usual room", () => {
    expect(src).toContain("return typeof key === \"string\" ? key : null;");
  });

  test("a field not found in time gets the usual room, never one left from another field", () => {
    expect(hook).toContain("if (++tries < 10) frame = requestAnimationFrame(measure);\n          else keep(NO_ROOM);");
  });

  test("the room changes only as a keyboard comes up, never as it goes, so nothing scrolls after it closes", () => {
    expect(hook).toContain("KeyboardEvents.addListener(\"keyboardWillShow\"");
    const hide = hook.slice(hook.indexOf("addListener(\"keyboardWillHide\""), hook.indexOf("return () =>"));
    expect(hide).toContain("up.current = null;");
    expect(hide).not.toContain("keep(");
    expect(hide).not.toContain("setRoom");
    expect(hook).not.toContain("keyboardDidHide");
  });

  test("a field focused as a sheet opens is placed again once the keyboard is up, only while the key floats", () => {
    expect(hook).toContain("if (up.current) scroll.current?.assureFocusedInputVisible();");
  });

  test("the room is measured only for the field the keyboard came up for", () => {
    expect(hook).toContain("if (!field || !view || !content || !end || findNodeHandle(field as never) !== e.target) {");
  });

  test("on unmount every listener is removed and the waiting frame cancelled", () => {
    const cleanup = hook.slice(hook.indexOf("return () => {"), hook.indexOf("}, [scroll, formEnd]);"));
    for (const line of ["cancelAnimationFrame(frame);", "show.remove();", "shown.remove();", "hide.remove();", "measureFor.current = () => {};"]) expect(cleanup).toContain(line);
    expect(hook.match(/KeyboardEvents\.addListener\(/g)?.length).toBe(3);
  });

  test("the top of the visible area stays clear of the native header's bar", () => {
    expect(src).toContain("const HEADER_BAR = 52;");
    expect(hook).toContain("const visibleTop = Math.max(top, st + HEADER_BAR) + space.md;");
    expect(hook).toContain("keyboardMaxGap({ windowHeight: h, keyboardHeight: e.height, fieldHeight, visibleTop })");
  });

  describe("the marker cancels the gap between rows the content puts before it", () => {
    // contentGap run as written, with StyleSheet.flatten merging style arrays as React Native does.
    const start = src.indexOf("function contentGap(");
    const body = src.slice(src.indexOf("{\n", start) + 2, src.indexOf("\n}\n", start));
    const flatten = (style: unknown): Record<string, unknown> | undefined => (Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : (style as Record<string, unknown> | undefined) ?? undefined);
    const contentGap = new Function("StyleSheet", "style", body).bind(null, { flatten }) as (style: unknown) => number;

    test("rowGap first, then gap", () => {
      expect(contentGap({ rowGap: 12, gap: 8 })).toBe(12);
      expect(contentGap({ gap: 8 })).toBe(8);
      expect(contentGap([{ gap: 8 }, { rowGap: 20 }])).toBe(20);
    });

    test("no gap, a column gap only, or a gap that is not a number gives none", () => {
      expect(contentGap(undefined)).toBe(0);
      expect(contentGap({ columnGap: 16 })).toBe(0);
      expect(contentGap({ gap: "10%" })).toBe(0);
    });
  });
});
