// Card and Chip, rendered: a tappable card is one button, a chip says whether it is chosen. How these tests run:
// tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { Text } from "react-native";
import { Card } from "../../src/ui/Card";
import { Chip } from "../../src/ui/Chip";

function counter() {
  const fn = () => void fn.calls++;
  fn.calls = 0;
  return fn;
}

describe("Card", () => {
  test("without onPress it is only a surface: no button, its content read as it is", async () => {
    const ui = await render(
      <Card>
        <Text>Water</Text>
      </Card>,
    );
    expect(ui.queryByRole("button")).toBeNull();
    expect(ui.getByText("Water")).toBeOnTheScreen();
  });

  test("with onPress it is one button, with its label and hint, and a press calls onPress once", async () => {
    const onPress = counter();
    const ui = await render(
      <Card onPress={onPress} accessibilityLabel="Water, 1.2 of 2.5 litres" accessibilityHint="Opens your water log">
        <Text>Water</Text>
      </Card>,
    );
    const card = ui.getByRole("button", { name: "Water, 1.2 of 2.5 litres" });
    expect(ui.getByHintText("Opens your water log")).toBe(card);
    await fireEvent.press(card);
    expect(onPress.calls).toBe(1);
  });
});

describe("Chip", () => {
  test("a chip that can be pressed is a button that says whether it is chosen", async () => {
    const onPress = counter();
    const ui = await render(<Chip label="Breakfast" onPress={onPress} />);
    const chip = ui.getByRole("button", { name: "Breakfast" });
    expect(chip).not.toBeSelected();
    expect(chip).toBeEnabled();
    await fireEvent.press(chip);
    expect(onPress.calls).toBe(1);
    await ui.rerender(<Chip label="Breakfast" selected onPress={onPress} />);
    expect(ui.getByRole("button", { name: "Breakfast" })).toBeSelected();
  });

  test("accessibilityLabel is what is heard when it differs from the label", async () => {
    const ui = await render(<Chip label="8 fl oz" accessibilityLabel="8 fluid ounces" onPress={() => undefined} />);
    expect(ui.getByRole("button", { name: "8 fluid ounces" })).toBeOnTheScreen();
    expect(ui.getByText("8 fl oz")).toBeOnTheScreen();
  });

  test("its touch area reaches 48 pt though it is drawn 36 tall", async () => {
    const ui = await render(<Chip label="Lunch" onPress={() => undefined} />);
    expect(ui.getByRole("button", { name: "Lunch" })).toHaveProp("hitSlop", { top: 6, bottom: 6 });
  });

  // A chip that only shows something is plain text: never “dimmed”, and still says whether it is chosen.
  test("a display-only chip is plain text, not dimmed, and keeps its selected state", async () => {
    const ui = await render(<Chip label="Vegan" />);
    // The chip itself, not the text inside it (the chip reads as one element on a phone).
    const chip = ui.getByText("Vegan").parent!;
    expect(chip.props.accessibilityRole).toBe("text");
    expect(chip).not.toBeDisabled();
    expect(chip).not.toBeSelected();
    expect(ui.queryByRole("button")).toBeNull();
    await ui.rerender(<Chip label="Vegan" selected />);
    expect(ui.getByText("Vegan").parent!).toBeSelected();
  });
});
