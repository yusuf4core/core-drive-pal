// The paywall's plans as a member meets them (PlanOption, drawn by PaywallView in PAYWALL_PLAN_ORDER with the plan
// chosenPlan picks): yearly first and selected as it opens, the exact yearly saving drawn on the yearly plan when the
// store's two prices give one, and not drawn when they do not. PaywallView itself pulls in the keyboard module, which
// these tests cannot load, so the plans are drawn as it draws them; tests/plus-offers.test.ts holds that it does.
// How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { render } from "@testing-library/react-native/pure";
import { chosenPlan, PAYWALL_PLAN_ORDER, type StorePrice } from "@4core/core/plus";
import { View } from "react-native";
import { PlanOption, type PlanPrices } from "../../src/components/plus/PlanOption";

const GBP = (price: number, priceString: string): StorePrice => ({ price, priceString, currencyCode: "GBP" });
const noop = () => undefined;

function plans(prices: PlanPrices) {
  const selected = chosenPlan(null, prices);
  return render(
    <View>
      {PAYWALL_PLAN_ORDER.map((period) => (
        <PlanOption key={period} period={period} prices={prices} selected={selected === period} onPress={noop} disabled={false} />
      ))}
    </View>,
  );
}

describe("the paywall's plans", () => {
  test("draws the exact saving on the yearly plan, which comes first and is selected", async () => {
    const ui = await plans({ monthly: GBP(4.99, "£4.99"), annual: GBP(37.99, "£37.99") });
    expect(ui.queryByText("Save £21.89 a year compared with monthly")).not.toBeNull();
    const buttons = ui.getAllByRole("button");
    expect(buttons.map((b) => String(b.props.accessibilityLabel).split(",")[0])).toEqual(["Yearly", "Monthly"]);
    expect(buttons[0]!.props.accessibilityState?.selected).toBe(true);
    expect(buttons[1]!.props.accessibilityState?.selected).toBe(false);
    // One clean sentence for VoiceOver, with the saving in it.
    expect(buttons[0]!.props.accessibilityLabel).toBe("Yearly, £37.99 a year, that’s £3.17 a month, save £21.89 a year compared with monthly.");
    expect(buttons[1]!.props.accessibilityLabel).toBe("Monthly, £4.99 a month.");
  });

  test("draws no saving when there is none: only yearly offered, or no saving at that price", async () => {
    const yearOnly = await plans({ monthly: null, annual: GBP(37.99, "£37.99") });
    expect(yearOnly.queryByText(/^Save /)).toBeNull();
    expect(yearOnly.getAllByRole("button")).toHaveLength(1);
    const none = await plans({ monthly: GBP(4.99, "£4.99"), annual: GBP(59.88, "£59.88") });
    expect(none.queryByText(/^Save /)).toBeNull();
  });

  test("one plan offered, of either kind: it is drawn selected, so there is nothing left to choose", async () => {
    for (const prices of [{ monthly: GBP(4.99, "£4.99"), annual: null }, { monthly: null, annual: GBP(37.99, "£37.99") }]) {
      const ui = await plans(prices);
      const buttons = ui.getAllByRole("button");
      expect(buttons).toHaveLength(1);
      expect(buttons[0]!.props.accessibilityState?.selected).toBe(true);
    }
  });
});
