// Button, IconButton and PressableScale, rendered: what a member hears, what a press does, and the still press under
// Reduce Motion. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { Text } from "react-native";
import { Button } from "../../src/ui/Button";
import { IconButton } from "../../src/ui/IconButton";
import { PressableScale } from "../../src/ui/PressableScale";
import { disabledOpacity, touch } from "../../src/ui/tokens";
import { setReduceMotion, setTestPrefs } from "../setup/native";

/** Counts presses. */
function counter() {
  const fn = () => void fn.calls++;
  fn.calls = 0;
  return fn;
}

describe("Button", () => {
  test("a screen reader hears a button named by its label", async () => {
    const ui = await render(<Button label="Save" />);
    const button = ui.getByRole("button", { name: "Save" });
    expect(button).toBeEnabled();
    expect(button).not.toBeBusy();
    expect(ui.getByText("Save")).toBeOnTheScreen();
  });

  test("accessibilityLabel is what is heard when it differs from the label", async () => {
    const ui = await render(<Button label="Add 8 fl oz" accessibilityLabel="Add 8 fluid ounces" />);
    expect(ui.getByRole("button", { name: "Add 8 fluid ounces" })).toBeOnTheScreen();
    expect(ui.queryByRole("button", { name: "Add 8 fl oz" })).toBeNull();
  });

  test("a press calls onPress once", async () => {
    const onPress = counter();
    const ui = await render(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(ui.getByRole("button", { name: "Save" }));
    expect(onPress.calls).toBe(1);
  });

  test("disabled: said to be dimmed, drawn faded, and a press does nothing", async () => {
    const onPress = counter();
    const ui = await render(<Button label="Save" disabled onPress={onPress} />);
    const button = ui.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress.calls).toBe(0);
    // The faded look is on the part that scales, inside the touch area.
    expect(button.children[0]).toHaveStyle({ opacity: disabledOpacity });
  });

  test("loading: busy and disabled, a spinner instead of the label, and a press does nothing", async () => {
    const onPress = counter();
    const ui = await render(<Button label="Save" loading onPress={onPress} />);
    const button = ui.getByRole("button", { name: "Save" });
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(ui.queryByText("Save")).toBeNull();
    await fireEvent.press(button);
    expect(onPress.calls).toBe(0);
  });

  test("waiting: busy and cannot be pressed, but keeps its label and full colour", async () => {
    const onPress = counter();
    const ui = await render(<Button label="Preparing..." waiting onPress={onPress} />);
    const button = ui.getByRole("button", { name: "Preparing..." });
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(ui.getByText("Preparing...")).toBeOnTheScreen();
    expect(button.children[0]).toHaveStyle({ opacity: 1 });
    await fireEvent.press(button);
    expect(onPress.calls).toBe(0);
  });
});

describe("IconButton", () => {
  test("named by its label, since it has no visible text", async () => {
    const onPress = counter();
    const ui = await render(<IconButton icon={null} label="Close" onPress={onPress} />);
    await fireEvent.press(ui.getByRole("button", { name: "Close" }));
    expect(onPress.calls).toBe(1);
  });

  test("disabled: said to be dimmed, and a press does nothing", async () => {
    const onPress = counter();
    const ui = await render(<IconButton icon={null} label="Close" disabled onPress={onPress} />);
    const button = ui.getByRole("button", { name: "Close" });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress.calls).toBe(0);
  });

  test("an on/off control is read as a switch, with the same label on and off", async () => {
    const ui = await render(<IconButton icon={null} label="Show password" toggled={false} />);
    expect(ui.getByRole("switch", { name: "Show password" })).not.toBeChecked();
    await ui.rerender(<IconButton icon={null} label="Show password" toggled />);
    expect(ui.getByRole("switch", { name: "Show password" })).toBeChecked();
    expect(ui.queryByRole("button")).toBeNull();
  });

  test("a small one still has a 48 pt touch area", async () => {
    const ui = await render(<IconButton icon={null} label="Close" size={32} />);
    expect(ui.getByRole("button", { name: "Close" })).toHaveProp("hitSlop", (touch - 32) / 2);
    const full = await render(<IconButton icon={null} label="Open" />);
    expect(full.getByRole("button", { name: "Open" })).toHaveProp("hitSlop", undefined);
  });
});

describe("PressableScale", () => {
  const draw = (style?: object) => (
    <PressableScale accessibilityRole="button" accessibilityLabel="Go" style={style}>
      <Text>Go</Text>
    </PressableScale>
  );

  test("shrinks while held and comes back on release", async () => {
    const ui = await render(draw());
    const touchArea = ui.getByRole("button", { name: "Go" });
    await fireEvent(touchArea, "responderGrant", {});
    expect(touchArea.children[0]).toHaveStyle({ transform: [{ scale: 0.97 }], opacity: 1 });
    await fireEvent(touchArea, "responderRelease", {});
    expect(touchArea.children[0]).toHaveStyle({ transform: [{ scale: 1 }] });
  });

  test("with the phone's Reduce Motion it dims a little instead of moving", async () => {
    setReduceMotion(true);
    const ui = await render(draw());
    const touchArea = ui.getByRole("button", { name: "Go" });
    await fireEvent(touchArea, "responderGrant", {});
    expect(touchArea.children[0]).toHaveStyle({ transform: [{ scale: 1 }], opacity: 0.75 });
  });

  test("the app's own Reduce animations does the same", async () => {
    setTestPrefs({ reduceAnimations: true });
    const ui = await render(draw());
    const touchArea = ui.getByRole("button", { name: "Go" });
    await fireEvent(touchArea, "responderGrant", {});
    expect(touchArea.children[0]).toHaveStyle({ transform: [{ scale: 1 }], opacity: 0.75 });
  });

  test("a disabled one neither moves nor dims when touched", async () => {
    const ui = await render(
      <PressableScale accessibilityRole="button" accessibilityLabel="Go" disabled>
        <Text>Go</Text>
      </PressableScale>,
    );
    const touchArea = ui.getByRole("button", { name: "Go" });
    await fireEvent(touchArea, "responderGrant", {});
    expect(touchArea.children[0]).toHaveStyle({ transform: [{ scale: 1 }], opacity: 1 });
  });

  test("placing styles (start, end, margins) go on the touch area, so a button pinned to the end stays there", async () => {
    const ui = await render(draw({ position: "absolute", end: 4, marginStart: 8, padding: 12, backgroundColor: "red" }));
    const touchArea = ui.getByRole("button", { name: "Go" });
    expect(touchArea).toHaveStyle({ position: "absolute", end: 4, marginStart: 8 });
    const scaled = touchArea.children[0] as typeof touchArea;
    expect(scaled).toHaveStyle({ padding: 12, backgroundColor: "red" });
    expect(scaled.props.style.end).toBeUndefined();
    expect(scaled.props.style.marginStart).toBeUndefined();
  });
});
