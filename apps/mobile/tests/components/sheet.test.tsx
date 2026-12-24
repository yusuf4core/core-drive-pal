// Sheet, rendered: shown only while visible, its title a heading, closed by the backdrop or Android's back, and a fade
// in place of the slide under Reduce Motion. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { StyleSheet, Text } from "react-native";
import { t } from "../../src/lib/i18n";
import { Sheet } from "../../src/ui/Sheet";
import { setReduceMotion } from "../setup/native";

const close = () => t("screens:ui.sheet.close");

function sheet(visible: boolean, onClose: () => void = () => undefined) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Add water">
      <Text>250 ml</Text>
    </Sheet>
  );
}

describe("Sheet", () => {
  test("nothing is drawn while it is closed", async () => {
    const ui = await render(sheet(false));
    expect(ui.queryByText("250 ml")).toBeNull();
    expect(ui.toJSON()).toBeNull();
  });

  test("open: its title is a heading and its content shows", async () => {
    const ui = await render(sheet(true));
    expect(ui.getByRole("header", { name: "Add water" })).toBeOnTheScreen();
    expect(ui.getByText("250 ml")).toBeOnTheScreen();
  });

  test("tapping the backdrop closes it, once", async () => {
    let closed = 0;
    const ui = await render(sheet(true, () => closed++));
    await fireEvent.press(ui.getByRole("button", { name: close(), includeHiddenElements: true }));
    expect(closed).toBe(1);
  });

  test("Android's back button closes it, once", async () => {
    let closed = 0;
    const ui = await render(sheet(true, () => closed++));
    await fireEvent(ui.container.children[0] as never, "requestClose");
    expect(closed).toBe(1);
  });

  test("it slides up, and with Reduce Motion it fades in place instead", async () => {
    const moving = await render(sheet(true));
    expect(moving.container.children[0]).toHaveProp("animationType", "slide");
    await moving.unmount();
    setReduceMotion(true);
    const still = await render(sheet(true));
    expect(still.container.children[0]).toHaveProp("animationType", "fade");
  });

  test("its top corners are rounded by start and end, so they hold in right to left", async () => {
    const ui = await render(sheet(true));
    const panel = ui.getByRole("header", { name: "Add water" }).parent!;
    const style = StyleSheet.flatten(panel.props.style);
    expect(style.borderTopStartRadius).toBeGreaterThan(0);
    expect(style.borderTopEndRadius).toBeGreaterThan(0);
    expect(style.borderTopLeftRadius).toBeUndefined();
    expect(style.borderTopRightRadius).toBeUndefined();
  });

  // The panel is modal for VoiceOver, which hides the backdrop's Close button, so the panel takes the escape gesture.
  test("VoiceOver: the backdrop's Close is hidden, and the escape gesture on the panel closes it, once", async () => {
    let closed = 0;
    const ui = await render(sheet(true, () => closed++));
    expect(ui.queryByRole("button", { name: close() })).toBeNull();
    expect(ui.getByRole("button", { name: close(), includeHiddenElements: true })).not.toBeVisible();
    const panel = ui.getByRole("header", { name: "Add water" }).parent!;
    await fireEvent(panel, "accessibilityEscape");
    expect(closed).toBe(1);
  });
});
