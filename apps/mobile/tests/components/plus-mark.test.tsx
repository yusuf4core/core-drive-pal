// The 4Core Plus mark as a member's phone draws it. With no pick (main): nothing, or the label as a plain heading
// where a card uses the mark as its title. With an option: one image, named “4Core Plus” once when labelled, hidden
// from screen readers when not. How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { render } from "@testing-library/react-native/pure";
import { View } from "react-native";
import { PaywallView } from "../../src/components/plus/PaywallView";
import { PlusMark, PlusMarkPick } from "../../src/components/plus/PlusMark";
import { ProfilePlusCard } from "../../src/components/plus/PlusOfferCard";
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

/** The mark's own drawings: an Svg whose box is the logo's 222 high (icons on the same screen are not). */
const marks = (ui: Awaited<ReturnType<typeof render>>) => ui.container.queryAll((n) => n.type === "RNSVGSvgView" && / 222$/.test(String(n.props.viewBox ?? "")));
const noop = () => undefined;
const PRICES = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };
const paywall = (
  <PaywallView store="app_store" state="ready" prices={PRICES} selected={null} onSelect={noop} onSubscribe={noop} onRetry={noop} onRestore={noop} restoring={false} buying={false} onClose={noop} onTerms={noop} onPrivacy={noop} />
);

describe("the paywall and the Profile card with each pick", () => {
  test("with no pick, neither draws a mark, and the Profile card keeps “4Core Plus” as its heading", async () => {
    expect(marks(await render(paywall))).toHaveLength(0);
    const card = await render(<ProfilePlusCard onSeePlus={noop} />);
    expect(marks(card)).toHaveLength(0);
    expect(card.getByRole("header", { name: name() })).toBeTruthy();
  });
  for (const option of PLUS_MARK_OPTIONS) {
    test(`${option}: the paywall draws the mark once, hidden, under the sheet's own “4Core Plus” title`, async () => {
      const ui = await render(<PlusMarkPick.Provider value={option}>{paywall}</PlusMarkPick.Provider>);
      const drawn = marks(ui);
      expect(drawn).toHaveLength(1);
      // Not read twice: the sheet's title says the name, the mark is hidden from screen readers.
      expect(drawn[0]!.props.accessibilityElementsHidden).toBe(true);
      expect(ui.getAllByText(name())).toHaveLength(1);
    });
    test(`${option}: the Profile card draws the mark once, named “4Core Plus” once`, async () => {
      const ui = await render(<PlusMarkPick.Provider value={option}><ProfilePlusCard onSeePlus={noop} /></PlusMarkPick.Provider>);
      const drawn = marks(ui);
      expect(drawn).toHaveLength(1);
      expect(drawn[0]!.props.accessibilityLabel).toBe(name());
      expect(labelled(ui, name())).toHaveLength(1);
      expect(ui.queryByRole("header", { name: name() })).toBeNull();
    });
  }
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
