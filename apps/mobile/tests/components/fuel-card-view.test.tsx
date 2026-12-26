// The 4Core Fuel card, drawn (FuelCardView). With brand false (FEATURES.fuelBrandFrom16 off) it is main's card: the
// 4Core mark and the title, no logo and no link. With brand true: the logo, read once as “4Core Fuel”, and the link to
// 4corefuel.com. And if the phone cannot open the link, the member gets a plain toast with the address, as Help does.
// How these tests run: tests/README.md.
import { describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { fuelCardCopy, FUEL_SITE_URL } from "@4core/core/fuel-waitlist";
import { Linking } from "react-native";
import { FUEL_LOGOS, FuelCardView } from "../../src/components/fuel/FuelCardView";
import { openFuelSite } from "../../src/components/fuel/open-fuel-site";
import { type as typeScale } from "../../src/ui/tokens";

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> | null };

function all(node: Node | Node[] | null, type: string): Node[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap((n) => all(n, type));
  const kids = (node.children ?? []).filter((c): c is Node => typeof c !== "string");
  return [...(node.type === type ? [node] : []), ...kids.flatMap((c) => all(c, type))];
}

async function card(brand: boolean | undefined, joined = false) {
  let opened = 0;
  const ui = await render(
    <FuelCardView joined={joined} email="member@example.com" onPress={() => undefined} brand={brand} onOpenSite={() => void opened++} />,
  );
  const tree = ui.toJSON() as Node | Node[] | null;
  return { ui, images: all(tree, "Image"), opened: () => opened };
}

const copy = fuelCardCopy({ joined: false, email: "member@example.com" });

describe("with brand false (the flag off) it is main's card", () => {
  for (const brand of [false, undefined]) {
    for (const joined of [false, true]) {
      test(`brand ${String(brand)}, ${joined ? "joined" : "not joined"}: no logo, no link, main's title`, async () => {
        const { ui, images } = await card(brand, joined);
        expect(images).toEqual([]);
        expect(ui.queryByRole("link")).toBeNull();
        expect(ui.queryByText(copy.link)).toBeNull();
        // main's title is a line of text (a heading), with the 4Core mark beside it.
        expect(ui.getByText(copy.title)).toBeOnTheScreen();
        expect(all(ui.toJSON() as Node | Node[] | null, "RNSVGSvgView").length).toBe(1);
        expect(ui.getByText(copy.eyebrow)).toBeOnTheScreen();
      });
    }
  }
});

describe("with brand true (the flag on)", () => {
  for (const joined of [false, true]) {
    test(`${joined ? "joined" : "not joined"}: one logo, the owner's file, read once as 4Core Fuel, and the link`, async () => {
      const { ui, images, opened } = await card(true, joined);
      expect(images.length).toBe(1);
      expect([FUEL_LOGOS.light, FUEL_LOGOS.dark]).toContain(images[0]?.props.source);
      expect(images[0]?.props.tintColor).toBeUndefined();
      expect(ui.getByRole("header", { name: copy.logo })).toBeOnTheScreen();
      // The title is the logo now, not a second line of text.
      expect(ui.queryByText(copy.title)).toBeNull();
      expect(all(ui.toJSON() as Node | Node[] | null, "RNSVGSvgView")).toEqual([]);
      const link = ui.getByRole("link", { name: copy.link });
      expect(ui.getByHintText(copy.linkHint)).toBe(link);
      // Body weight, in the accent colour: the bold line under it and the button stay the strong ones.
      expect(ui.getByText(copy.link)).toHaveStyle({ fontFamily: typeScale.body.fontFamily, fontSize: typeScale.body.fontSize });
      await fireEvent.press(link);
      expect(opened()).toBe(1);
    });
  }
});

describe("opening the site", () => {
  test("opens 4corefuel.com and shows nothing when the phone can open it", async () => {
    const asked: string[] = [];
    const toasts: string[] = [];
    const real = Linking.openURL;
    Linking.openURL = async (url: string) => void asked.push(url);
    try {
      await openFuelSite((m) => void toasts.push(m));
    } finally {
      Linking.openURL = real;
    }
    expect(asked).toEqual([FUEL_SITE_URL]);
    expect(toasts).toEqual([]);
  });

  test("when the phone cannot open it, a plain toast with the address, and nothing thrown", async () => {
    const toasts: string[] = [];
    const real = Linking.openURL;
    Linking.openURL = async () => {
      throw new Error("No browser");
    };
    try {
      await openFuelSite((m) => void toasts.push(m));
    } finally {
      Linking.openURL = real;
    }
    expect(toasts).toEqual(["Visit 4corefuel.com"]);
  });
});
