// Text, Header, EmptyState, Skeleton and CountUp, rendered: headings a screen reader can jump between, Bold Text,
// one “Loading” for a whole skeleton, and numbers that are heard at their final value. How these tests run:
// tests/README.md.
import { BOLDER_FONT } from "@4core/core/display";
import { describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { StyleSheet, Text as RNText } from "react-native";
import { t } from "../../src/lib/i18n";
import { CountUp } from "../../src/ui/CountUp";
import { EmptyState } from "../../src/ui/EmptyState";
import { Header } from "../../src/ui/Header";
import { Bone, Skeleton } from "../../src/ui/Skeleton";
import { Text } from "../../src/ui/Text";
import { type as typeScale } from "../../src/ui/tokens";
import { setBoldText, setReduceMotion } from "../setup/native";

describe("Text", () => {
  test("heading and section text are headings; body text is not", async () => {
    const ui = await render(
      <>
        <Text variant="heading">Today</Text>
        <Text variant="section">Water</Text>
        <Text>Drink a glass</Text>
      </>,
    );
    expect(ui.getByRole("header", { name: "Today" })).toBeOnTheScreen();
    expect(ui.getByRole("header", { name: "Water" })).toBeOnTheScreen();
    expect(ui.queryByRole("header", { name: "Drink a glass" })).toBeNull();
  });

  test("a role passed in wins over the variant's", async () => {
    const ui = await render(<Text variant="heading" accessibilityRole="text">Today</Text>);
    expect(ui.queryByRole("header")).toBeNull();
  });

  test("follows the system text size, up to twice for body text and one and a half times for headings", async () => {
    const ui = await render(
      <>
        <Text variant="title">Big</Text>
        <Text>Small</Text>
      </>,
    );
    expect(ui.getByText("Big")).toHaveProp("maxFontSizeMultiplier", 1.5);
    expect(ui.getByText("Small")).toHaveProp("maxFontSizeMultiplier", 2);
  });

  test("with the phone's Bold Text on, the brand font steps up one weight", async () => {
    const plain = await render(<Text>Hello</Text>);
    const font = typeScale.body.fontFamily as string;
    expect(BOLDER_FONT[font]).toBeTruthy();
    expect(BOLDER_FONT[font]).not.toBe(font);
    expect(plain.getByText("Hello")).toHaveStyle({ fontFamily: font });
    await plain.unmount();
    setBoldText(true);
    const bold = await render(<Text>Hello</Text>);
    expect(bold.getByText("Hello")).toHaveStyle({ fontFamily: BOLDER_FONT[font] });
  });

  test("tones colour the words without changing them", async () => {
    const ui = await render(
      <>
        <Text tone="danger">Wrong code</Text>
        <Text>Right code</Text>
      </>,
    );
    const danger = StyleSheet.flatten(ui.getByText("Wrong code").props.style).color;
    const plain = StyleSheet.flatten(ui.getByText("Right code").props.style).color;
    expect(danger).toBeTruthy();
    expect(danger).not.toBe(plain);
  });
});

describe("Header", () => {
  test("the title is a heading, with the subtitle above it and the side controls either side", async () => {
    const ui = await render(<Header title="Fuel" subtitle="Thursday" left={<RNText>Back</RNText>} right={<RNText>Edit</RNText>} />);
    expect(ui.getByRole("header", { name: "Fuel" })).toBeOnTheScreen();
    expect(ui.getByText("Thursday")).toBeOnTheScreen();
    // In reading order: the leading control, the words, the trailing control. A row, so it flips in right to left.
    const row = ui.container.children[0] as { props: { style: object }; children: unknown[] };
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: "row" });
    expect(ui.toJSON() && JSON.stringify(ui.toJSON()).match(/Back|Thursday|Fuel|Edit/g)).toEqual(["Back", "Thursday", "Fuel", "Edit"]);
  });

  test("with no subtitle only the title shows", async () => {
    const ui = await render(<Header title="Fuel" />);
    expect(ui.getAllByText(/./)).toHaveLength(1);
  });
});

describe("EmptyState", () => {
  test("a heading, what it means, and the one thing to do next", async () => {
    let pressed = 0;
    const ui = await render(<EmptyState title="No meals yet" body="Meals you log today show here." action={{ label: "Log a meal", onPress: () => pressed++ }} />);
    expect(ui.getByRole("header", { name: "No meals yet" })).toBeOnTheScreen();
    expect(ui.getByText("Meals you log today show here.")).toBeOnTheScreen();
    await fireEvent.press(ui.getByRole("button", { name: "Log a meal" }));
    expect(pressed).toBe(1);
  });

  test("with no action there is no button", async () => {
    const ui = await render(<EmptyState title="No meals yet" />);
    expect(ui.queryByRole("button")).toBeNull();
  });
});

describe("Skeleton", () => {
  const skeleton = (
    <Skeleton>
      <Bone height={20} />
      <Bone height={20} width="60%" />
    </Skeleton>
  );

  test("a screen reader hears one “Loading” for the whole group, not each block", async () => {
    const ui = await render(skeleton);
    const group = ui.getByRole("progressbar", { name: t("screens:ui.skeleton.loading") });
    expect(group).toBeOnTheScreen();
    const blocks = group.children[0] as Parameters<typeof expect>[0];
    expect(blocks).not.toBeVisible();
  });

  test("the blocks pulse slowly", async () => {
    const ui = await render(<Bone height={20} />);
    expect(ui.container.children[0]).toHaveStyle({ animationDuration: "1400ms", animationIterationCount: "infinite" });
  });

  test("with Reduce Motion the blocks are still", async () => {
    setReduceMotion(true);
    const ui = await render(<Bone height={20} />);
    const block = ui.container.children[0] as { props: { style: Record<string, unknown> } };
    expect(block.props.style.animationName).toBeUndefined();
    expect(block).toHaveStyle({ height: 20 });
  });
});

describe("CountUp", () => {
  test("a screen reader hears only the final value, formatted, and the moving digits are hidden from it", async () => {
    const ui = await render(<CountUp value={1250} format="grouped" />);
    expect(ui.getByLabelText("1,250")).toBeOnTheScreen();
    expect(ui.queryByDisplayValue("1,250")).toBeNull();
    expect(ui.getByDisplayValue("1,250", { includeHiddenElements: true })).not.toBeVisible();
  });

  test("it counts up from zero when it first shows", async () => {
    const ui = await render(<CountUp value={80} format="percent" />);
    const digits = ui.getByDisplayValue("80%", { includeHiddenElements: true });
    expect(digits.props.animatedProps.text).toBe("0%");
  });

  test("with Reduce Motion it shows the value at once", async () => {
    setReduceMotion(true);
    const ui = await render(<CountUp value={80} format="percent" />);
    const digits = ui.getByDisplayValue("80%", { includeHiddenElements: true });
    expect(digits.props.animatedProps.text).toBe("80%");
  });

  test("a new value is heard at once", async () => {
    const ui = await render(<CountUp value={3} />);
    await ui.rerender(<CountUp value={4} />);
    expect(ui.getByLabelText("4")).toBeOnTheScreen();
    expect(ui.queryByLabelText("3")).toBeNull();
  });
});
