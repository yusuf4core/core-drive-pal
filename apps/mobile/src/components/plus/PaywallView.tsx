// The 4Core Plus paywall, drawn from props alone so the development preview can show every state
// (fourcore://dev/plus). The screen that buys is src/app/plus.tsx. Words and rules: packages/core/src/plus.ts.
//
// Plain and calm: both prices, the billed amount first and the yearly plan's monthly equivalent smaller, the key
// information the UK subscription rules ask for directly above the buy button, and links to the 4Core Plus terms,
// Privacy and Restore. Nothing is chosen for the member, there is one primary action, and no countdowns, trials or
// pressure.
import { keyInformation, paywallCopy, paywallStateLine, planLines, plusBenefits, type PaywallState, type PlusFeature, type PlusPeriod, type Store, type StorePrice } from "@4core/core/plus";
import { Check } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { t } from "@/lib/i18n";
import { Button, coreColours, radius, space, Text, useColours, useScheme } from "@/ui";

export type PaywallProps = {
  store: Store;
  /** The Plus feature the member tapped to get here, for the one-line note at the top. */
  feature?: PlusFeature | null;
  state: PaywallState;
  prices: { monthly: StorePrice | null; annual: StorePrice | null };
  selected: PlusPeriod | null;
  onSelect: (p: PlusPeriod) => void;
  onSubscribe: () => void;
  onRetry: () => void;
  onRestore: () => void;
  restoring: boolean;
  buying: boolean;
  onClose: () => void;
  onTerms: () => void;
  onPrivacy: () => void;
  /** Development preview only: list every benefit, built or not. */
  allBenefits?: boolean;
};

/** Four short strokes in the 4 Cores' colours: the paywall's only colour, beside the name. */
function CoresMark() {
  const scheme = useScheme();
  const cores = coreColours[scheme];
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", gap: space.xs }}>
      {[cores.energy, cores.performance, cores.hydration, cores.recovery].map((colour) => (
        <View key={colour} style={{ width: 20, height: 4, borderRadius: 2, backgroundColor: colour }} />
      ))}
    </View>
  );
}

function PlanOption({ period, prices, selected, onPress, disabled }: { period: PlusPeriod; prices: PaywallProps["prices"]; selected: boolean; onPress: () => void; disabled: boolean }) {
  const c = useColours();
  const lines = planLines(period, prices);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={[lines.name, lines.price, lines.perMonth, lines.saving].filter(Boolean).join(", ")}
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
        {lines.saving ? <Text variant="caption" tone="muted">{lines.saving}</Text> : null}
      </View>
      <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: selected ? c.accentMark : c.borderStrong, backgroundColor: selected ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
        {selected ? <Check size={14} strokeWidth={3} color={c.onAccent} /> : null}
      </View>
    </Pressable>
  );
}

function LinkText({ label, onPress, hint }: { label: string; onPress: () => void; hint?: string }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityHint={hint} hitSlop={8} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text variant="label" style={{ color: c.accentText }}>{label}</Text>
    </Pressable>
  );
}

/**
 * The key information the UK subscription rules ask for: together, set apart, directly above the buy button, with no
 * link or tap needed to read it. Words and sums: keyInformation in packages/core/src/plus.ts.
 */
function KeyInformation({ store, prices }: { store: PaywallProps["store"]; prices: PaywallProps["prices"] }) {
  const c = useColours();
  const k = keyInformation(store, prices);
  return (
    <View style={{ gap: space.md, padding: space.lg, borderRadius: radius.inner, borderCurve: "continuous", borderWidth: 1, borderColor: c.border, backgroundColor: c.surface2 }}>
      <Text variant="bodyStrong" accessibilityRole="header">{k.title}</Text>
      <Text variant="caption">{k.renews}</Text>
      {k.plans.map((plan) => (
        <View key={plan.period} style={{ gap: space.xxs }}>
          <Text variant="label">{plan.billed}</Text>
          {plan.perMonth ? <Text variant="caption" tone="muted">{plan.perMonth}</Text> : null}
        </View>
      ))}
      {[k.minimum, k.cancel, k.reminders, k.coolingOff, k.priceChange].map((line) => (
        <Text key={line} variant="caption">{line}</Text>
      ))}
    </View>
  );
}

export function PaywallView(p: PaywallProps) {
  const c = useColours();
  const copy = paywallCopy(p.store, p.feature);
  const benefits = plusBenefits({ includeUnbuilt: p.allBenefits });
  const line = paywallStateLine(p.state, p.store);
  const showPlans = p.state === "ready" || p.state === "cancelled" || p.state === "failed" || p.state === "loading";
  const finished = p.state === "subscribed" || p.state === "done" || p.state === "pending";
  const chosen = p.selected ? planLines(p.selected, p.prices) : null;
  const links = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.xl }}>
      <LinkText label={copy.terms} onPress={p.onTerms} />
      <LinkText label={copy.privacy} onPress={p.onPrivacy} />
      <LinkText label={p.restoring ? t("plus:state.restoring") : copy.restore} onPress={p.restoring ? () => undefined : p.onRestore} />
    </View>
  );

  const footer = finished ? (
    <Button label={t("plus:paywall.close")} onPress={p.onClose} />
  ) : p.state === "offline" ? (
    <Button label={t("plus:state.tryAgain")} variant="secondary" onPress={p.onRetry} />
  ) : p.state === "unavailable" ? (
    <Button label={t("plus:paywall.close")} variant="secondary" onPress={p.onClose} />
  ) : (
    <View style={{ gap: space.xs }}>
      <Button label={chosen ? chosen.button : copy.subscribe} onPress={p.onSubscribe} disabled={!chosen || p.state === "loading"} loading={p.buying} />
      {chosen ? null : <Text variant="caption" tone="muted" align="center">{copy.chooseFirst}</Text>}
      {links}
    </View>
  );

  return (
    <SheetScreen title={copy.title} footer={footer}>
      <View style={{ gap: space.md }}>
        <CoresMark />
        {copy.fromFeature ? <Text variant="bodyStrong">{copy.fromFeature}</Text> : null}
        <Text>{copy.intro}</Text>
      </View>

      <View style={{ gap: space.md }}>
        <SectionLabel>{copy.includes}</SectionLabel>
        {benefits.map((b) => (
          <View key={b.id} accessible style={{ flexDirection: "row", gap: space.md }}>
            <Check size={18} strokeWidth={2} color={c.accentText} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: space.xxs }}>
              <Text variant="bodyStrong">{b.title}</Text>
              <Text variant="caption" tone="muted">{b.body}</Text>
            </View>
          </View>
        ))}
      </View>

      {line ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.inner, borderCurve: "continuous", backgroundColor: p.state === "failed" ? c.dangerBg : c.surface2 }}>
          {p.state === "loading" ? <ActivityIndicator color={c.textMuted} /> : null}
          <Text style={{ flex: 1, color: p.state === "failed" ? c.danger : c.text }}>{line}</Text>
        </View>
      ) : null}

      {showPlans ? (
        <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
          <SectionLabel>{copy.choose}</SectionLabel>
          {(["monthly", "annual"] as const).map((period) => (
            <PlanOption key={period} period={period} prices={p.prices} selected={p.selected === period} onPress={() => p.onSelect(period)} disabled={p.state === "loading" || p.buying || !p.prices[period]} />
          ))}
        </View>
      ) : null}

      {/* Last in the scroll, so it sits directly above the buy button. */}
      {showPlans ? <KeyInformation store={p.store} prices={p.prices} /> : links}
    </SheetScreen>
  );
}
