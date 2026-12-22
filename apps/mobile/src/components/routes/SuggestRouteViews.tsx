// What the Suggest a route sheet shows in each state, as plain views with no data loading, so the dev preview
// (fourcore://dev/route-suggest) and the real flow draw exactly the same thing. Words come from packages/core.
import { t } from "@/lib/i18n";
import { loopRows, problemText, retrySameDistance, routeDistance, type RouteProblem } from "@4core/core/route-suggest-text";
import type { DistanceUnit } from "@4core/core/gps-run";
import type { RouteLoop } from "@4core/core/route-suggest";
import { Check, MapPin, Route as RouteIcon, WifiOff } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import { LoopsMap } from "./LoopsMap";
import { Button, Chip, radius, space, Text, touch, useColours, useScheme } from "@/ui";

export type SuggestState =
  | { kind: "choose" }
  | { kind: "loading" }
  | { kind: "loops"; loops: RouteLoop[]; selected: number }
  | { kind: "problem"; problem: RouteProblem }
  | { kind: "location"; access: "ask" | "denied" | "off" };

type Props = {
  state: SuggestState;
  unit: DistanceUnit;
  /** The distances on offer, in metres, and the one chosen. */
  choices: number[];
  distanceM: number;
  onDistance: (m: number) => void;
  onFind: () => void;
  onSelect: (i: number) => void;
  onFollow: () => void;
  onDismiss: () => void;
  onBack: () => void;
  onSettings: () => void;
};

export function SuggestRouteBody(p: Props) {
  const c = useColours();
  const { state } = p;
  if (state.kind === "loading") {
    return (
      <View style={{ minHeight: 260, alignItems: "center", justifyContent: "center", gap: space.md }} accessibilityLiveRegion="polite">
        <ActivityIndicator color={c.accentMark} />
        <Text variant="bodyStrong" align="center">{t("routes:loading.title")}</Text>
        <Text tone="muted" align="center">{t("routes:loading.body")}</Text>
      </View>
    );
  }
  if (state.kind === "loops") return <Loops {...p} loops={state.loops} selected={state.selected} />;
  if (state.kind === "problem") {
    const words = problemText(state.problem);
    const again = retrySameDistance(state.problem);
    const final = state.problem === "cap";
    return (
      <Message icon={state.problem === "offline" ? <WifiOff size={28} color={c.textMuted} /> : <RouteIcon size={28} color={c.textMuted} />} title={words.title} body={words.body}>
        {final ? <Button label={t("routes:sheet.close")} variant="secondary" onPress={p.onDismiss} /> : <Button label={again ? t("routes:sheet.tryAgain") : t("routes:sheet.otherDistance")} onPress={again ? p.onFind : p.onBack} />}
        {final ? null : <Button label={t("routes:sheet.notNow")} variant="ghost" onPress={p.onDismiss} />}
      </Message>
    );
  }
  if (state.kind === "location") {
    const settings = state.access !== "ask";
    return (
      <Message icon={<MapPin size={28} color={c.textMuted} />} title={state.access === "off" ? t("routes:location.servicesOff") : t("routes:location.title")} body={t("routes:location.body")}>
        {settings ? <Button label={t("routes:location.settings")} onPress={p.onSettings} /> : null}
        <Button label={t("routes:sheet.close")} variant={settings ? "ghost" : "secondary"} onPress={p.onDismiss} />
      </Message>
    );
  }
  return <Choose {...p} />;
}

function Choose({ unit, choices, distanceM, onDistance, onFind }: Props) {
  return (
    <View style={{ gap: space.lg }}>
      <Text tone="muted">{t("routes:sheet.intro")}</Text>
      <View style={{ gap: space.sm }}>
        <Text variant="label">{t("routes:sheet.distance")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }} accessibilityRole="radiogroup">
          {choices.map((m) => (
            <Chip key={m} label={t("routes:sheet.distanceOption", { distance: routeDistance(m, unit) })} selected={m === distanceM} onPress={() => onDistance(m)} />
          ))}
        </View>
      </View>
      <Text variant="caption" tone="muted">{t("routes:sheet.privacy")}</Text>
      <Button label={t("routes:sheet.find")} onPress={onFind} />
    </View>
  );
}

function Loops({ loops, selected, unit, onSelect, onFollow, onDismiss }: Props & { loops: RouteLoop[]; selected: number }) {
  const c = useColours();
  const dark = useScheme() === "dark";
  const rows = loopRows(loops, unit);
  return (
    <View style={{ gap: space.lg }}>
      <Text variant="bodyStrong" accessibilityRole="header">{t("routes:loops.title", { count: loops.length })}</Text>
      <LoopsMap loops={loops.map((l) => l.points)} selected={selected} dark={dark} label={t("routes:loops.mapLabel")} quiet={c.textMuted} />
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {rows.map((row, i) => {
          const on = i === selected;
          return (
            <Pressable
              key={row.id}
              onPress={() => onSelect(i)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={row.label}
              style={({ pressed }) => ({ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.inner, borderCurve: "continuous", borderWidth: 1, borderColor: on ? c.accentMark : c.border, backgroundColor: on ? c.accentSoft : c.surface, opacity: pressed ? 0.8 : 1 })}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong" style={{ color: on ? c.accentText : c.text }}>{`${row.name}  ${row.distance}`}</Text>
                <Text variant="caption" tone="muted">{`${row.closeness}. ${row.surface}`}</Text>
              </View>
              {on ? <Check size={20} color={c.accentText} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" tone="muted">{t("routes:loops.guide")}</Text>
      <View style={{ gap: space.sm }}>
        <Button label={t("routes:sheet.follow")} onPress={onFollow} />
        <Button label={t("routes:sheet.notNow")} variant="ghost" onPress={onDismiss} />
      </View>
    </View>
  );
}

function Message({ icon, title, body, children }: { icon: React.ReactNode; title: string; body: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.lg, paddingTop: space.lg }}>
      <View style={{ alignItems: "center", gap: space.md }}>
        {icon}
        <Text variant="heading" align="center" accessibilityRole="alert">{title}</Text>
        <Text tone="muted" align="center">{body}</Text>
      </View>
      <View style={{ gap: space.sm }}>{children}</View>
    </View>
  );
}
