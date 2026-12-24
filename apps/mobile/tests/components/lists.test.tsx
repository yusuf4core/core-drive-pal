// ListGroup, ListRow and ListItem, rendered, with choice rows on iOS and Android (ui/roles.ts). How these tests run:
// tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { Text } from "react-native";
import { ListGroup, ListRow } from "../../src/ui/ListGroup";
import { ListItem } from "../../src/ui/ListItem";
import { native, setPlatform, setReduceMotion } from "../setup/native";

function counter() {
  const fn = () => void fn.calls++;
  fn.calls = 0;
  return fn;
}

describe("ListGroup", () => {
  test("its title is a heading, and every row is drawn", async () => {
    const ui = await render(
      <ListGroup title="Units">
        <ListRow label="Weight" value="kg" onPress={() => undefined} />
        <ListRow label="Height" value="cm" onPress={() => undefined} />
      </ListGroup>,
    );
    expect(ui.getByRole("header", { name: "Units" })).toBeOnTheScreen();
    expect(ui.getAllByRole("button")).toHaveLength(2);
  });

  test("with no title there is no heading", async () => {
    const ui = await render(
      <ListGroup>
        <ListRow label="Weight" onPress={() => undefined} />
      </ListGroup>,
    );
    expect(ui.queryByRole("header")).toBeNull();
  });
});

describe("ListRow", () => {
  test("the label, value and detail are heard together, and a press calls onPress once", async () => {
    const onPress = counter();
    const ui = await render(<ListRow label="Units" value="Metric" detail="Kilograms and centimetres" onPress={onPress} />);
    const row = ui.getByRole("button", { name: "Units, Metric, Kilograms and centimetres" });
    await fireEvent.press(row);
    expect(onPress.calls).toBe(1);
  });

  test("accessibilityLabel and accessibilityHint replace what is heard", async () => {
    const ui = await render(<ListRow label="Units" value="Metric" accessibilityLabel="Units: metric" accessibilityHint="Changes the units" onPress={() => undefined} />);
    const row = ui.getByRole("button", { name: "Units: metric" });
    expect(ui.getByHintText("Changes the units")).toBe(row);
  });

  test("a setting with a switch is one switch: the row says on or off and a press flips it", async () => {
    const changes: boolean[] = [];
    const ui = await render(<ListRow label="Sound" toggle={{ value: false, onChange: (next) => changes.push(next) }} />);
    // The drawn switch is hidden from screen readers, so the setting is said once.
    const switches = ui.getAllByRole("switch");
    expect(switches).toHaveLength(1);
    const row = ui.getByRole("switch", { name: "Sound" });
    expect(row).not.toBeChecked();
    await fireEvent.press(row);
    expect(changes).toEqual([true]);
    await ui.rerender(<ListRow label="Sound" toggle={{ value: true, onChange: (next) => changes.push(next) }} />);
    expect(ui.getByRole("switch", { name: "Sound" })).toBeChecked();
  });

  test("disabled: still a button, said to be dimmed, and a press does nothing", async () => {
    const onPress = counter();
    const ui = await render(<ListRow label="Export my data" disabled onPress={onPress} />);
    const row = ui.getByRole("button", { name: "Export my data" });
    expect(row).toBeDisabled();
    await fireEvent.press(row);
    expect(onPress.calls).toBe(0);
  });

  test("a disabled setting does not flip", async () => {
    const changes: boolean[] = [];
    const ui = await render(<ListRow label="Sound" disabled toggle={{ value: false, onChange: (next) => changes.push(next) }} />);
    const row = ui.getByRole("switch", { name: "Sound" });
    expect(row).toBeDisabled();
    await fireEvent.press(row);
    expect(changes).toEqual([]);
  });

  describe("a choice row (ui/roles.ts)", () => {
    test("iOS: a button that says it is selected, and a press calls onPress once", async () => {
      const onPress = counter();
      const ui = await render(<ListRow label="Kilograms" selected onPress={onPress} />);
      const row = ui.getByRole("button", { name: "Kilograms" });
      expect(row).toBeSelected();
      await fireEvent.press(row);
      expect(onPress.calls).toBe(1);
      await ui.rerender(<ListRow label="Kilograms" selected={false} onPress={onPress} />);
      expect(ui.getByRole("button", { name: "Kilograms" })).not.toBeSelected();
    });

    test("Android: a radio button that says it is checked", async () => {
      setPlatform("android");
      const ui = await render(<ListRow label="Kilograms" selected onPress={() => undefined} />);
      expect(ui.getByRole("radio", { name: "Kilograms" })).toBeChecked();
      await ui.rerender(<ListRow label="Kilograms" selected={false} onPress={() => undefined} />);
      expect(ui.getByRole("radio", { name: "Kilograms" })).not.toBeChecked();
    });

    test("a choice that is turned off is dimmed and a press does nothing", async () => {
      const onPress = counter();
      const ui = await render(<ListRow label="Kilograms" selected={false} disabled onPress={onPress} />);
      const row = ui.getByRole("button", { name: "Kilograms" });
      expect(row).toBeDisabled();
      await fireEvent.press(row);
      expect(onPress.calls).toBe(0);
    });
  });

  test("a row that only shows a value is plain text, not dimmed", async () => {
    const ui = await render(<ListRow label="Version" value="1.0.0" />);
    const row = ui.getByLabelText("Version, 1.0.0");
    expect(row.props.accessibilityRole).toBe("text");
    expect(row).not.toBeDisabled();
    expect(ui.queryByRole("button")).toBeNull();
  });

  test("a row turned off is still dimmed, even with nothing to press", async () => {
    const ui = await render(<ListRow label="Version" value="1.0.0" disabled />);
    expect(ui.getByLabelText("Version, 1.0.0")).toBeDisabled();
  });

  test("at large text sizes the label and value wrap rather than being cut short", async () => {
    const small = await render(<ListRow label="Units" value="Metric" onPress={() => undefined} />);
    expect(small.getByText("Units")).toHaveProp("numberOfLines", 2);
    await small.unmount();
    native.fontScale = 1.5;
    const large = await render(<ListRow label="Units" value="Metric" onPress={() => undefined} />);
    expect(large.getByText("Units").props.numberOfLines).toBeUndefined();
    expect(large.getByText("Metric").props.numberOfLines).toBeUndefined();
  });

  test("the chevron points to the end: it flips in a right-to-left language", async () => {
    const ltr = await render(<ListRow label="Units" onPress={() => undefined} />);
    const arrow = () => ltr.container.queryAll((n) => n.type === "RNSVGSvgView")[0]!;
    expect(JSON.stringify(arrow().props.style)).not.toContain("scaleX");
    await ltr.unmount();
    native.rtl = true;
    const rtl = await render(<ListRow label="Units" onPress={() => undefined} />);
    const flipped = rtl.container.queryAll((n) => n.type === "RNSVGSvgView")[0]!;
    expect(JSON.stringify(flipped.props.style)).toContain('"scaleX":-1');
  });
});

describe("ListItem", () => {
  const row = (
    <ListItem>
      <Text>Set 1</Text>
    </ListItem>
  );

  test("a row rises as it fades in, fades out, and the rows around it close up", async () => {
    const ui = await render(row);
    const view = ui.getByText("Set 1").parent!;
    expect(view.props.entering.kind).toBe("Keyframe");
    expect(view.props.exiting.kind).toBe("FadeOut");
    expect(view.props.layout.kind).toBe("LinearTransition");
  });

  test("with Reduce Motion it only cross-fades, and the rows jump into place", async () => {
    setReduceMotion(true);
    const ui = await render(row);
    const view = ui.getByText("Set 1").parent!;
    expect(view.props.entering.kind).toBe("FadeIn");
    expect(view.props.exiting.kind).toBe("FadeOut");
    expect(view.props.layout).toBeUndefined();
  });
});
