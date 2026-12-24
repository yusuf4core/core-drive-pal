// SegmentedControl and Toast, rendered on iOS and Android (roles from ui/roles.ts). How these tests run:
// tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { Text } from "react-native";
import { t } from "../../src/lib/i18n";
import { SegmentedControl } from "../../src/ui/SegmentedControl";
import { ToastInSheet, ToastProvider, useToast } from "../../src/ui/Toast";
import { announcements, haptics, setPlatform } from "../setup/native";

/** The row that holds the segments. It is a container, not one element a screen reader stops on, so it is found by
 * its role prop rather than by a role query. */
const row = (ui: { container: { queryAll: (f: (n: { props: Record<string, unknown> }) => boolean) => { props: Record<string, unknown> }[] } }, role: string) =>
  ui.container.queryAll((n) => n.props.accessibilityRole === role);

const options = [
  { value: "plan", label: "Plan" },
  { value: "history", label: "History" },
] as const;

describe("SegmentedControl as tabs", () => {
  test("iOS: a tab bar of buttons, the chosen one selected", async () => {
    const ui = await render(<SegmentedControl options={[...options]} value="plan" onChange={() => undefined} />);
    expect(row(ui, "tabbar")).toHaveLength(1);
    expect(ui.getByRole("button", { name: "Plan" })).toBeSelected();
    expect(ui.getByRole("button", { name: "History" })).not.toBeSelected();
  });

  test("Android: a tab list of tabs, the chosen one selected", async () => {
    setPlatform("android");
    const ui = await render(<SegmentedControl options={[...options]} value="plan" onChange={() => undefined} />);
    expect(row(ui, "tablist")).toHaveLength(1);
    expect(ui.getByRole("tab", { name: "Plan" })).toBeSelected();
    expect(ui.getByRole("tab", { name: "History" })).not.toBeSelected();
  });

  test("a press chooses that tab once, with a selection tick only when it changes", async () => {
    const chosen: string[] = [];
    const ui = await render(<SegmentedControl options={[...options]} value="plan" onChange={(v) => chosen.push(v)} />);
    await fireEvent.press(ui.getByRole("button", { name: "History" }));
    expect(chosen).toEqual(["history"]);
    expect(haptics).toEqual(["selection"]);
    await fireEvent.press(ui.getByRole("button", { name: "Plan" }));
    expect(chosen).toEqual(["history", "plan"]);
    expect(haptics).toEqual(["selection"]);
  });
});

describe("SegmentedControl as a choice", () => {
  const units = [
    { value: "kg", label: "kg" },
    { value: "lb", label: "lb" },
  ];

  test("iOS: a group named by its question, the chosen option a selected button", async () => {
    const ui = await render(<SegmentedControl role="choice" accessibilityLabel="Weight unit" options={units} value="kg" onChange={() => undefined} />);
    expect(row(ui, "radiogroup").map((n) => n.props.accessibilityLabel)).toEqual(["Weight unit"]);
    expect(ui.getByRole("button", { name: "kg" })).toBeSelected();
    expect(ui.getByRole("button", { name: "lb" })).not.toBeSelected();
  });

  test("Android: radio buttons, the chosen one checked", async () => {
    setPlatform("android");
    const ui = await render(<SegmentedControl role="choice" accessibilityLabel="Weight unit" options={units} value="kg" onChange={() => undefined} />);
    expect(ui.getByRole("radio", { name: "kg" })).toBeChecked();
    expect(ui.getByRole("radio", { name: "lb" })).not.toBeChecked();
  });
});

/** A screen with a button that shows a toast with Undo, and the sheet copy a presented screen holds. */
function Screen({ onUndo }: { onUndo: () => void }) {
  const toast = useToast();
  return (
    <>
      <Text accessibilityRole="button" onPress={() => toast("Water logged", "default", { action: { label: "Undo", onPress: onUndo } })}>
        Log
      </Text>
      <ToastInSheet />
    </>
  );
}

const draw = (onUndo: () => void = () => undefined) => (
  <ToastProvider>
    <Screen onUndo={onUndo} />
  </ToastProvider>
);

describe("Toast", () => {
  test("nothing shows until something is said", async () => {
    const ui = await render(draw());
    expect(ui.queryByRole("alert")).toBeNull();
  });

  test("iOS: the message shows as an alert, and VoiceOver is told it and that Undo is there", async () => {
    const ui = await render(draw());
    await fireEvent.press(ui.getByRole("button", { name: "Log" }));
    expect(ui.getByText("Water logged")).toBeOnTheScreen();
    expect(announcements).toEqual([t("screens:ui.toast.isAvailable", { message: "Water logged", label: "Undo" })]);
  });

  test("Undo calls its action once and the toast goes", async () => {
    let undone = 0;
    const ui = await render(draw(() => undone++));
    await fireEvent.press(ui.getByRole("button", { name: "Log" }));
    await fireEvent.press(ui.getByText("Undo"));
    expect(undone).toBe(1);
    expect(ui.queryByText("Water logged")).toBeNull();
  });

  test("VoiceOver's escape gesture dismisses it without undoing", async () => {
    let undone = 0;
    const ui = await render(draw(() => undone++));
    await fireEvent.press(ui.getByRole("button", { name: "Log" }));
    await fireEvent(ui.getByText("Water logged").parent!, "accessibilityEscape");
    expect(ui.queryByText("Water logged")).toBeNull();
    expect(undone).toBe(0);
  });

  test("iOS, over a sheet: VoiceOver gets a copy with Undo, which a double tap runs once", async () => {
    let undone = 0;
    const ui = await render(draw(() => undone++));
    await fireEvent.press(ui.getByRole("button", { name: "Log" }));
    // The copy draws nothing and takes no touches: it is there for VoiceOver only.
    const copy = ui.getAllByRole("button", { name: "Undo" }).find((n) => n.props.onAccessibilityTap)!;
    expect(copy).toBeTruthy();
    expect(ui.getByRole("alert", { name: "Water logged" })).toHaveProp("onAccessibilityTap");
    await fireEvent(copy, "accessibilityTap");
    expect(undone).toBe(1);
    expect(ui.queryByText("Water logged")).toBeNull();
    expect(ui.queryByRole("alert")).toBeNull();
  });

  test("Android: no announcement (the toast's live region reads it) and no sheet copy", async () => {
    setPlatform("android");
    const ui = await render(draw());
    await fireEvent.press(ui.getByRole("button", { name: "Log" }));
    expect(announcements).toEqual([]);
    expect(ui.getByText("Water logged").parent!).toHaveProp("accessibilityLiveRegion", "polite");
    // No VoiceOver copy: the only Undo is the drawn one.
    expect(ui.getAllByText("Undo")).toHaveLength(1);
    expect(ui.queryByRole("alert", { name: "Water logged" })).toBeNull();
  });
});
