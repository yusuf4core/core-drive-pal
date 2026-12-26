// The 4Core Fuel card itself: words, logo and link, with no data and no calls. FuelCard (FuelCard.tsx) gives it the
// member's state and what the buttons do; the development preview (fourcore://dev/fuel-card) gives it made-up state
// and buttons that do nothing. Every word, the logo's size and clear space come from packages/core (fuel-waitlist.ts).
import { fuelCardCopy, fuelLogoBox, FUEL_LOGO_CARD_WIDTH } from "@4core/core/fuel-waitlist";
import type { ComponentRef, Ref } from "react";
import { Image, Pressable, View } from "react-native";
import { FourMark } from "@/components/FourMark";
// From each file, not "@/ui", so tests/components/fuel-card-view.test.tsx can draw it.
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Text } from "@/ui/Text";
import { useColours, useScheme } from "@/ui/theme";
import { space } from "@/ui/tokens";

/** The owner's logo files, unchanged but for a straight scale (@1x, @2x, @3x): black for light mode, white for dark. */
export const FUEL_LOGOS = {
  light: require("../../../assets/brand/4corefuel-logo-black.png"),
  dark: require("../../../assets/brand/4corefuel-logo-white.png"),
} as const;

const LOGO = fuelLogoBox(FUEL_LOGO_CARD_WIDTH);

type Props = {
  joined: boolean;
  email: string;
  busy?: boolean;
  onPress: () => void;
  /** Measured by Fuel, so a water message keeps clear of the button. */
  buttonRef?: Ref<ComponentRef<typeof View>>;
  /** FEATURES.fuelBrandFrom16: the logo and the link. Off, the card is as it was. */
  brand?: boolean;
  /** Opens FUEL_SITE_URL in the browser (FuelCard); the preview's does nothing. */
  onOpenSite?: () => void;
};

export function FuelCardView({ joined, email, busy = false, onPress, buttonRef, brand = false, onOpenSite }: Props) {
  const c = useColours();
  const scheme = useScheme();
  const copy = fuelCardCopy({ joined, email });
  return (
    <Card style={{ gap: space.md }}>
      {brand ? (
        <View style={{ gap: space.xs }}>
          <Text variant="label" tone="accent">{copy.eyebrow}</Text>
          {/* Drawn whole and never tinted by a theme colour, and the file's own transparent border is the clear space. */}
          <View accessible accessibilityRole="header" accessibilityLabel={copy.logo} style={{ alignSelf: "flex-start", padding: LOGO.padding }}>
            <Image source={FUEL_LOGOS[scheme]} resizeMode="contain" style={{ width: LOGO.width, aspectRatio: LOGO.aspectRatio }} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
            <FourMark size={24} color={c.text} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="label" tone="accent">{copy.eyebrow}</Text>
            <Text variant="heading">{copy.title}</Text>
          </View>
        </View>
      )}
      <Text>{copy.body}</Text>
      {brand ? (
        <Pressable
          onPress={onOpenSite}
          accessibilityRole="link"
          accessibilityLabel={copy.link}
          accessibilityHint={copy.linkHint}
          hitSlop={8}
          style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
        >
          <Text tone="accent">{copy.link}</Text>
        </Pressable>
      ) : null}
      <Text variant="bodyStrong">{copy.status}</Text>
      <Text variant="caption" tone="muted">{copy.note}</Text>
      <View ref={buttonRef}><Button label={copy.button} variant={joined ? "secondary" : "primary"} onPress={onPress} loading={busy} /></View>
    </Card>
  );
}
