// The 4Core Plus paywall, drawn from props alone so the development preview can show every state
// (fourcore://dev/plus). The screen that buys is src/app/plus.tsx. Words and rules: packages/core/src/plus.ts.
//
// Plain and calm: both prices, yearly first (the owner, 26 December 2026), the billed amount first and the yearly
// plan's monthly equivalent smaller, the exact yearly saving worked out from the store's two prices, then the key
// information the UK subscription rules ask for, then the buy button straight after it in the same scroll (never
// pinned, so the button is never reachable without the key information above it), and links to the 4Core Plus terms,
// Privacy and Restore. Prices are only ever the store's own strings: skeletons until it answers, and a plan it does not
// offer is left out. Yearly is chosen as it opens (chosenPlan in core, decided by the screen); monthly is one tap away,
// and a screen reader says which is selected. One primary action, and no countdowns, timers, trials or pressure.
import { comparisonRows } from "@4core/core/plus-offers";
import { keyInformation, missingPlanLine, PAYWALL_PLAN_ORDER, paywallCopy, paywallStateLine, planLines, planName, type PaywallState, type PlusFeature, type PlusPeriod, type Store, type StorePrice } from "@4core/core/plus";
import { Check } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, useWindowDimensions, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { t } from "@/lib/i18n";
import { Bone, Button, radioRole, radius, Skeleton, space, Text, useColours } from "@/ui";
import { PlusMark } from "./PlusMark";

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
  /** The store's price for one style pack, once packs are on sale: the free side of that row says it. Never written here. */
  packPrice?: string | null;
  /** On the done screen: the plan, its price and the next payment (doneSummary in core), when the store has said. */
  summary?: string | null;
};

/** A plan's card while the store's price is on its way: its name, and a skeleton where the price goes. */
function PlanSkeleton({ period }: { period: PlusPeriod }) {
  const c = useColours();
  return (
    <View style={{ padding: space.lg, gap: space.xs, borderRadius: radius.inner, borderCurve: "continuous", borderWidth: 2, borderColor: c.border, backgroundColor: c.surface }}>
      <Text variant="bodyStrong">{planName(period)}</Text>
      <Skeleton style={{ gap: space.xs }}>
        <Bone width="45%" height={22} />
        <Bone width="30%" height={14} />
      </Skeleton>
    </View>
  );
}

function PlanOption({ period, prices, selected, onPress, disabled }: { period: PlusPeriod; prices: PaywallProps["prices"]; selected: boolean; onPress: () => void; disabled: boolean }) {
  const c = useColours();
  const lines = planLines(period, prices);
  // No store price: this plan is not offered.
  if (!lines) return null;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      {...radioRole(selected, { disabled })}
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
        {/* The exact saving, from the store's two prices (yearlySavingLine in core): plain words, no badge or deadline. */}
        {lines.saving ? <Text variant="caption" style={{ color: c.accentText }}>{lines.saving}</Text> : null}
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

/** One group of the key information: a small lead, then its lines in body size. */
function KeyGroup({ lead, children }: { lead: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="section" tone="muted" accessibilityRole="header">{lead}</Text>
      {children}
    </View>
  );
}

/**
 * The key information the UK subscription rules ask for: together, set apart, in body size (never small print),
 * readable with no link or tap, and straight before the buy button. Words and sums: keyInformation in
 * packages/core/src/plus.ts. Nothing until the store's prices are in.
 */
function KeyInformation({ store, prices }: { store: PaywallProps["store"]; prices: PaywallProps["prices"] }) {
  const c = useColours();
  const k = keyInformation(store, prices);
  if (!k) return null;
  return (
    <View style={{ gap: space.lg, padding: space.lg, borderRadius: radius.inner, borderCurve: "continuous", borderWidth: 1, borderColor: c.border, backgroundColor: c.surface2 }}>
      <Text variant="subheading" accessibilityRole="header">{k.title}</Text>
      <KeyGroup lead={k.paying.lead}>
        <Text>{k.paying.renews}</Text>
        <Text>{k.paying.firstPayment}</Text>
        {k.paying.plans.map((plan) => (
          <View key={plan.period}>
            {/* The billed amount, bold; the monthly figure smaller and muted beneath, so the billed amount leads. */}
            <Text variant="bodyStrong">{plan.billed}</Text>
            {plan.perMonth ? <Text variant="caption" tone="muted">{plan.perMonth}</Text> : null}
          </View>
        ))}
        <Text>{k.paying.minimum}</Text>
      </KeyGroup>
      <KeyGroup lead={k.cancelling.lead}>
        <Text>{k.cancelling.cancel}</Text>
      </KeyGroup>
      <KeyGroup lead={k.reminders.lead}>
        {k.reminders.lines.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </KeyGroup>
    </View>
  );
}

/**
 * Free against Plus: the owner's rows from core (PLUS_COMPARISON), in order: what the price buys. Two columns under each
 * row's name; at a text size of 1.35 and up (as ListGroup) they stack, each value under its own Free or Plus label. A
 * screen reader hears each row as one sentence. Rows planned for later are not here: see LaterRows.
 */
function Comparison({ rows }: { rows: ReturnType<typeof comparisonRows> }) {
  const c = useColours();
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const column = stacked ? ({ alignSelf: "stretch", gap: space.xxs } as const) : ({ flexGrow: 1, flexShrink: 1, flexBasis: 120, gap: space.xxs } as const);
  return (
    <View style={{ borderRadius: radius.inner, borderCurve: "continuous", borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>
      {rows.map((r, i) => (
        <View key={r.id} accessible accessibilityLabel={r.spoken} style={{ padding: space.lg, gap: space.sm, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
          <Text variant="bodyStrong">{r.title}</Text>
          <View style={{ flexDirection: stacked ? "column" : "row", flexWrap: stacked ? "nowrap" : "wrap", columnGap: space.lg, rowGap: space.sm }}>
            <View style={column}>
              <Text variant="caption" tone="muted">{t("plus:paywall.compareFree")}</Text>
              <Text tone="muted">{r.free}</Text>
            </View>
            <View style={column}>
              <Text variant="caption" style={{ color: c.accentText }}>{t("plus:paywall.comparePlus")}</Text>
              <Text variant="bodyStrong">{r.plus}</Text>
            </View>
          </View>
          {r.note ? <Text variant="caption" tone="muted">{r.note}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/**
 * Planned, not built and not promised (the rows core marks `later`): under their own small heading below the list, never among what
 * the price buys today. Each is read as one sentence that says it is coming later.
 */
function LaterRows({ rows }: { rows: ReturnType<typeof comparisonRows> }) {
  if (!rows.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="muted" accessibilityRole="header">{t("plus:compare.laterTitle")}</Text>
      {rows.map((r) => (
        <View key={r.id} accessible accessibilityLabel={r.spoken} style={{ gap: space.xxs }}>
          <Text>{r.title}</Text>
          <Text variant="caption" tone="muted">{r.plus}</Text>
        </View>
      ))}
    </View>
  );
}

export function PaywallView(p: PaywallProps) {
  const c = useColours();
  const copy = paywallCopy(p.store, p.feature);
  const rows = comparisonRows({ packPrice: p.packPrice });
  const line = paywallStateLine(p.state, p.store);
  const loading = p.state === "loading";
  const showPlans = p.state === "ready" || p.state === "cancelled" || p.state === "failed" || p.state === "notSaved" || loading;
  const finished = p.state === "subscribed" || p.state === "done" || p.state === "pending";
  const problem = p.state === "failed" || p.state === "notSaved";
  const chosen = p.selected ? planLines(p.selected, p.prices) : null;
  // Restore cannot work where the store is missing or out of reach: it is not offered there.
  const restoreWorks = p.state !== "unavailable" && p.state !== "offline";
  const links = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.xl }}>
      <LinkText label={copy.terms} onPress={p.onTerms} />
      <LinkText label={copy.privacy} onPress={p.onPrivacy} />
      {restoreWorks ? <LinkText label={p.restoring ? t("plus:state.restoring") : copy.restore} hint={copy.restoreHint} onPress={p.restoring ? () => undefined : p.onRestore} /> : null}
    </View>
  );

  // In the scroll, straight after the key information, at every text size: never pinned above it.
  const actions = finished ? (
    <View style={{ gap: space.xs }}>
      {p.state === "done" && p.summary ? <Text align="center">{p.summary}</Text> : null}
      <Button label={t("plus:paywall.close")} onPress={p.onClose} />
      {p.state === "done" ? <Text variant="caption" tone="muted" align="center">{copy.doneNext}</Text> : null}
    </View>
  ) : p.state === "offline" ? (
    <View style={{ gap: space.xs }}>
      <Button label={t("plus:state.tryAgain")} variant="secondary" onPress={p.onRetry} />
      {links}
    </View>
  ) : p.state === "unavailable" ? (
    <View style={{ gap: space.xs }}>
      <Button label={t("plus:paywall.close")} variant="secondary" onPress={p.onClose} />
      {links}
    </View>
  ) : (
    <View style={{ gap: space.xs }}>
      <Button
        label={chosen ? chosen.button : copy.subscribe}
        onPress={p.onSubscribe}
        disabled={!chosen || loading}
        loading={p.buying}
        accessibilityHint={chosen ? undefined : copy.chooseFirst}
      />
      {chosen || loading ? null : <Text variant="caption" tone="muted" align="center">{copy.chooseFirst}</Text>}
      {links}
    </View>
  );

  return (
    <SheetScreen title={copy.title}>
      <View style={{ gap: space.md }}>
        {/* The 4Core Plus mark; the sheet's title already says 4Core Plus, so it is not read twice. */}
        <PlusMark height={40} />
        {copy.fromFeature ? <Text variant="bodyStrong">{copy.fromFeature}</Text> : null}
        <Text>{copy.intro}</Text>
      </View>

      <View style={{ gap: space.md }}>
        <SectionLabel>{t("plus:paywall.compareTitle")}</SectionLabel>
        <Comparison rows={rows.filter((r) => !r.tag)} />
      </View>
      <LaterRows rows={rows.filter((r) => r.tag)} />

      {line ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.inner, borderCurve: "continuous", backgroundColor: problem ? c.dangerBg : c.surface2 }}>
          {loading ? <ActivityIndicator color={c.textMuted} /> : null}
          <Text style={{ flex: 1, color: problem ? c.danger : c.text }}>{line}</Text>
        </View>
      ) : null}

      {showPlans ? (
        <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
          <SectionLabel>{copy.choose}</SectionLabel>
          {PAYWALL_PLAN_ORDER.map((period) =>
            loading ? (
              <PlanSkeleton key={period} period={period} />
            ) : (
              <PlanOption key={period} period={period} prices={p.prices} selected={p.selected === period} onPress={() => p.onSelect(period)} disabled={p.buying} />
            ),
          )}
          {/* One plan offered: say so, so the other is not simply missing. */}
          {!loading && missingPlanLine(p.prices) ? <Text variant="caption" tone="muted">{missingPlanLine(p.prices)}</Text> : null}
        </View>
      ) : null}

      {showPlans && !loading ? <KeyInformation store={p.store} prices={p.prices} /> : null}
      {actions}
    </SheetScreen>
  );
}
