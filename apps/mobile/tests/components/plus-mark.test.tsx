// The 4Core Plus mark as a member's phone draws it. With no pick (main): nothing, or the label as a plain heading
// where a card uses the mark as its title. With an option: one image, named “4Core Plus” once when labelled, hidden
// from screen readers when not. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { render } from "@testing-library/react-native/pure";
import { View } from "react-native";
import { PlusMark } from "../../src/components/plus/PlusMark";
import { PLUS_MARK_OPTIONS } from "../../src/components/plus/mark";
import { t } from "../../src/lib/i18n";

const name = () => t("plus:name");
const labelled = (ui: Awaited<ReturnType<typeof render>>, label: string) => ui.container.queryAll((n) => n.props.accessibilityLabel === label);

describe("no pick", () => {
  test("draws nothing at all", async () => {
    const ui = await render(<View testID="box"><PlusMark height={40} /></View>);
    expect(ui.getByTestId("box").children).toHaveLength(0);
  });
  test("with a label, shows the label as a heading in place of the mark", async () => {
    const ui = await render(<PlusMark height={22} label={name()} />);
    expect(ui.getByRole("header", { name: name() })).toBeTruthy();
    expect(ui.container.queryAll((n) => n.type === "RNSVGSvgView")).toHaveLength(0);
  });
});

describe("each option, once picked", () => {
  for (const option of PLUS_MARK_OPTIONS) {
    for (const height of [40, 16]) {
      test(`${option} at ${height} pt: one image, named “4Core Plus” once`, async () => {
        const ui = await render(<PlusMark option={option} height={height} label={name()} />);
        expect(labelled(ui, name())).toHaveLength(1);
        expect(ui.getByRole("image", { name: name() })).toBeTruthy();
      });
      test(`${option} at ${height} pt with no label: hidden from screen readers`, async () => {
        const ui = await render(<PlusMark option={option} height={height} />);
        const svg = ui.container.queryAll((n) => n.type === "RNSVGSvgView");
        expect(svg).toHaveLength(1);
        expect(svg[0]!.props.accessibilityElementsHidden).toBe(true);
        expect(svg[0]!.props.importantForAccessibility).toBe("no-hide-descendants");
      });
    }
  }
});
