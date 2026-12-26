// The 4Core Fuel card from 16, with the logo and the link (FEATURES.fuelBrandFrom16, off until the owner switches it
// on, after the waitlist migration and the privacy policy are live). This pins:
// - the flag is off, and with it off the card is main's: 18 and over, the same header, no logo, no link;
// - who sees the card at each age, with the flag off and on;
// - the card, the logo and the link are only on the Fuel tab (and its development preview), never in a workout, a GPS
//   session, training together or onboarding;
// - the link opens 4corefuel.com in the system browser, with a label and a hint;
// - the logo files are the owner's, straight scaled: their proportions, transparency and @2x and @3x, never tinted.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { FUEL_LOGO, FUEL_LOGO_CARD_WIDTH, FUEL_SITE_URL, fuelCardShown } from "@4core/core/fuel-waitlist";

const app = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(app, path), "utf8");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.tsx?$/.test(name) ? [full.slice(app.length + 1)] : [];
  });
}
const SRC = files(join(app, "src"));
const using = (pattern: RegExp) => SRC.filter((f) => pattern.test(read(f))).sort();

/** Every module a file imports, requires or re-exports, resolved to a path under apps/mobile with no extension. */
function imports(file: string, source = read(file)): string[] {
  const specifiers = [...source.matchAll(/(?:\bfrom|\bimport|\brequire\s*\(|\bimport\s*\()\s*["']([^"']+)["']/g)].map((m) => m[1] ?? "");
  return specifiers.flatMap((s) => {
    const path = s.startsWith("@/") ? join("src", s.slice(2)) : s.startsWith(".") ? join(file, "..", s) : null;
    return path ? [path.replace(/\.(tsx?|js)$/, "")] : [];
  });
}
/** The files that load a module, under whatever name they give it. */
const importers = (module: string) => SRC.filter((f) => imports(f).includes(module)).sort();

describe("the flag", () => {
  test("is off", () => {
    expect(read("src/lib/features.ts")).toMatch(/\n {2}fuelBrandFrom16: false,\n/);
  });

  test("decides both the age rule and the logo and link, in one place", () => {
    const card = read("src/components/fuel/FuelCard.tsx");
    expect(card).toContain("const brand = FEATURES.fuelBrandFrom16;");
    expect(card).toContain("fuelCardShown(ageOn(dob, Date.now()), brand)");
    expect(card).toContain("brand={brand}");
  });
});

describe("who sees the card, the logo and the link", () => {
  test("under 16 never; 16 and 17 only with the flag on; 18 and over either way", () => {
    for (let age = 10; age <= 70; age++) {
      expect({ age, off: fuelCardShown(age, false), on: fuelCardShown(age, true) }).toEqual({ age, off: age >= 18, on: age >= 16 });
    }
  });

  test("an unknown age or birthday shows nothing", () => {
    expect(fuelCardShown(Number.NaN, true)).toBe(false);
    expect(read("src/components/fuel/FuelCard.tsx")).toContain(": false;\n  const waitlist = useFuelWaitlist(shown);\n  if (!shown || !waitlist.loaded) return null;");
  });
});

describe("with the flag off, the card is main's", () => {
  test("the same header, words and button, and the logo and link only behind brand", () => {
    const view = read("src/components/fuel/FuelCardView.tsx");
    // main's header row, word for word.
    expect(view).toContain(`        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
            <FourMark size={24} color={c.text} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="label" tone="accent">{copy.eyebrow}</Text>
            <Text variant="heading">{copy.title}</Text>
          </View>
        </View>`);
    expect(view).toContain(`      <Text>{copy.body}</Text>
      {brand ? (`);
    expect(view).toContain(`      ) : null}
      <Text variant="bodyStrong">{copy.status}</Text>
      <Text variant="caption" tone="muted">{copy.note}</Text>
      <View ref={buttonRef}><Button label={copy.button} variant={joined ? "secondary" : "primary"} onPress={onPress} loading={busy} /></View>
    </Card>`);
    expect(view).toContain("brand = false");
    // The logo and the link appear once each, inside `brand ?`.
    expect(view.match(/<Image /g)?.length).toBe(1);
    expect(view.match(/accessibilityRole="link"/g)?.length).toBe(1);
  });

  test("Fuel still measures the card's button (FuelCard buttonRef)", () => {
    expect(read("src/app/(tabs)/fuel/index.tsx")).toContain('<FuelCard buttonRef={around.ref("waitlist")} />');
    expect(read("src/components/fuel/FuelDayScreen.tsx")).toContain("footer={(buttonRef) => <FuelCard buttonRef={buttonRef} />}");
    expect(read("src/components/fuel/FuelCard.tsx")).toContain("buttonRef={buttonRef}");
  });
});

describe("where the drink shows", () => {
  test("only on the Fuel tab and its preview, never in a workout, GPS session, training together or onboarding", () => {
    // By the module loaded, not the name it is given, so an import under another name is caught too.
    expect(importers("src/components/fuel/FuelCard")).toEqual(["src/app/(tabs)/fuel/index.tsx", "src/components/fuel/FuelDayScreen.tsx"]);
    expect(importers("src/components/fuel/FuelCardView")).toEqual(["src/app/dev/fuel-card.tsx", "src/components/fuel/FuelCard.tsx"]);
    expect(importers("src/components/fuel/open-fuel-site")).toEqual(["src/components/fuel/FuelCard.tsx"]);
    expect(using(/FUEL_SITE_URL|4corefuel-logo/)).toEqual(["src/components/fuel/FuelCardView.tsx", "src/components/fuel/open-fuel-site.ts"]);
  });

  test("the import check sees an import under another name, a relative path and a require", () => {
    const at = "src/components/squad/Elsewhere.tsx";
    const seen = (line: string) => imports(at, line).includes("src/components/fuel/FuelCard");
    expect(seen('import { FuelCard as Drink } from "@/components/fuel/FuelCard";')).toBe(true);
    expect(seen('import { FuelCard } from "../fuel/FuelCard";')).toBe(true);
    expect(seen('import * as Fuel from "../fuel/FuelCard.tsx";')).toBe(true);
    expect(seen('const { FuelCard } = require("@/components/fuel/FuelCard");')).toBe(true);
    expect(seen('const Drink = lazy(() => import("@/components/fuel/FuelCard"));')).toBe(true);
    expect(seen('import { FuelCardView } from "@/components/fuel/FuelCardView";')).toBe(false);
  });
});

describe("the link", () => {
  test("opens 4corefuel.com in the system browser, never throwing", () => {
    expect(FUEL_SITE_URL).toBe("https://4corefuel.com");
    // Drawn and pressed in tests/components/fuel-card-view.test.tsx, with the toast when it cannot open.
    expect(read("src/components/fuel/open-fuel-site.ts")).toContain("return Linking.openURL(FUEL_SITE_URL).then(");
    expect(read("src/components/fuel/FuelCard.tsx")).toContain("onOpenSite={() => void openFuelSite(toast)}");
  });

  test("a refused join shows the refusal line, not the connection one (the rule is fuelWaitlistErrorToast in core)", () => {
    const card = read("src/components/fuel/FuelCard.tsx");
    expect(card).toContain('onError: (error) => toast(fuelWaitlistErrorToast(error).message, "error"),');
    expect(card).not.toContain("FUEL_WAITLIST_TOASTS.failed");
    expect(read("../../packages/api/src/fuel-waitlist.ts").match(/throw withCode\(error\)/g)?.length).toBe(2);
  });

  test("is a link with a label and a hint, at least 44 points tall", () => {
    const view = read("src/components/fuel/FuelCardView.tsx");
    const link = view.slice(view.indexOf("<Pressable"), view.indexOf("</Pressable>"));
    for (const part of ["onPress={onOpenSite}", 'accessibilityRole="link"', "accessibilityLabel={copy.link}", "accessibilityHint={copy.linkHint}", "minHeight: 44", '<Text tone="accent">{copy.link}</Text>']) {
      expect(link).toContain(part);
    }
  });

  test("the preview's link and buttons do nothing, and it can show the flag-on look", () => {
    const preview = read("src/app/dev/fuel-card.tsx");
    expect(preview.match(/onOpenSite=\{\(\) => undefined\}/g)?.length).toBe(2);
    expect(preview).toContain('params.brand === "1"');
    expect(preview).not.toContain("Linking");
  });
});

describe("the logo", () => {
  const png = (path: string) => {
    const b = readFileSync(join(app, path));
    expect(b.subarray(1, 4).toString("latin1")).toBe("PNG");
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), colourType: b[25] };
  };

  test("is the owner's file at @1x, @2x and @3x, straight scaled, with its transparency", () => {
    for (const colour of ["black", "white"]) {
      for (const scale of [1, 2, 3]) {
        const file = `assets/brand/4corefuel-logo-${colour}${scale === 1 ? "" : `@${scale}x`}.png`;
        const { width, height, colourType } = png(file);
        expect({ file, width }).toEqual({ file, width: FUEL_LOGO_CARD_WIDTH * scale });
        expect(Math.abs(height - (width * FUEL_LOGO.height) / FUEL_LOGO.width)).toBeLessThan(1);
        expect({ file, colourType }).toEqual({ file, colourType: 6 }); // RGBA: transparent
      }
    }
  });

  test("black in light mode, white in dark, drawn at its own proportions and never tinted", () => {
    const view = read("src/components/fuel/FuelCardView.tsx");
    expect(view).toContain('light: require("../../../assets/brand/4corefuel-logo-black.png")');
    expect(view).toContain('dark: require("../../../assets/brand/4corefuel-logo-white.png")');
    expect(view).toContain("source={FUEL_LOGOS[scheme]}");
    expect(view).toContain("style={{ width: LOGO.width, aspectRatio: LOGO.aspectRatio }}");
    expect(view).toContain('resizeMode="contain"');
    expect(view).not.toMatch(/tintColor|tint=/);
    expect(view).toContain("accessibilityLabel={copy.logo}");
  });
});
