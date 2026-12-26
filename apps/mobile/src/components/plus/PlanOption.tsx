// One plan on the 4Core Plus paywall (PaywallView.tsx): its name, the billed price, the yearly plan's monthly
// equivalent and the exact yearly saving, with its selected state for a screen reader. Words and sums: planLines in
// packages/core/src/plus.ts. Its own file, importing the base components directly, so
// tests/components/plus-paywall-plans.test.tsx can draw it as members see it.
import { planLines, type PlusPeriod, type StorePrice } from "@4core/core/plus";
import { Check } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { radioRole } from "../../ui/roles";
import { Text } from "../../ui/Text";
import { useColours } from "../../ui/theme";
import { radius, space } from "../../ui/tokens";

export type PlanPrices = { monthly: StorePrice | null; annual: StorePrice | null };

export function PlanOption({ period, prices, selected, onPress, disabled }: { period: PlusPeriod; prices: PlanPrices; selected: boolean; onPress: () => void; disabled: boolean }) {
  const c = useColours();
  const lines = planLines(period, prices);
  // No store price: this plan is not offered.
  if (!lines) return null;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      {...radioRole(selected, { disabled })}
      accessibilityLabel={lines.spoken}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.inner,
        borderCurve: "continuous",
        borderWidth: 2,
        borderColor: selected ? c.accentMark : c.border,
        backgroundColor: pressed ? c.pressed : c.surface,
        opacity: disabled ? 0.45 : 1,
      })}
    >
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text variant="bodyStrong">{lines.name}</Text>
        {/* The billed amount leads; the yearly plan's monthly equivalent follows it, smaller (store rules). */}
        <Text variant="data">{lines.price}</Text>
        {lines.perMonth ? <Text variant="caption" tone="muted">{lines.perMonth}</Text> : null}
        {/* The exact saving, from the store's two prices (yearlySavingLine in core): plain words, no badge or deadline. */}
        {lines.saving ? <Text variant="caption" style={{ color: c.accentText }}>{lines.saving}</Text> : null}
      </View>
      <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: selected ? c.accentMark : c.borderStrong, backgroundColor: selected ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
        {selected ? <Check size={14} strokeWidth={3} color={c.onAccent} /> : null}
      </View>
    </Pressable>
  );
}
