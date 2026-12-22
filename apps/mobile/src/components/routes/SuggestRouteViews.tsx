// What the Suggest a route sheet shows in each state, as plain views with no data loading, so the dev preview
// (fourcore://dev/route-suggest) and the real flow draw exactly the same thing. Words come from packages/core.
// The content scrolls (SuggestRouteContent); the state's buttons are pinned under it (SuggestRouteActions), so Follow
// this route is always on screen. When the state changes, screen reader focus moves to its heading (the Find button
// it replaced is gone), and when routes arrive the selected one is said once after it (useAnnounce).
import { t } from "@/lib/i18n";
import { locationText, loopRows, mapLabel, privacyLine, problemAction, problemText, routeDistance, routesFoundSpoken, type RouteProblem } from "@4core/core/route-suggest-text";
import type { DistanceUnit } from "@4core/core/gps-run";
import type { RouteLoop } from "@4core/core/route-suggest";
import { Check, MapPin, Route as RouteIcon, WifiOff } from "lucide-react-native";
import { useEffect, useRef, type ComponentRef } from "react";
import { AccessibilityInfo, ActivityIndicator, Pressable, View } from "react-native";
import { LoopsMap } from "./LoopsMap";
import { Button, Chip, radius, space, Text, touch, useAnnounce, useColours, useScheme } from "@/ui";

export type SuggestState =
  | { kind: "choose" }
  | { kind: "loading" }
  | { kind: "loops"; loops: RouteLoop[]; selected: number }
  | { kind: "problem"; problem: RouteProblem }
  | { kind: "location"; access: "ask" | "denied" | "off" };

export type SuggestProps = {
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

type Heading = ComponentRef<typeof View>;

/** Moves screen reader focus to `ref` each time `key` changes after the first view (a state replaced the last). */
function useFocusOn(ref: React.RefObject<Heading | null>, key: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => {
      // The app's way to move focus (as ui/announce.tsx does for a field).
      if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current as never, "focus");
    }, 150);
    return () => clearTimeout(id);
  }, [key, ref]);
}

const stateKey = (s: SuggestState) => (s.kind === "problem" ? `problem-${s.problem}` : s.kind === "location" ? `location-${s.access}` : s.kind);

/** The scrolling part of the sheet for a state. */
export function SuggestRouteContent(p: SuggestProps) {
  const c = useColours();
  const { state } = p;
  const heading = useRef<Heading>(null);
  useFocusOn(heading, stateKey(state));
  if (state.kind === "loading") {
    return (
      <View ref={heading} style={{ minHeight: 220, alignItems: "center", justifyContent: "center", gap: space.md }} accessible accessibilityLabel={`${t("routes:loading.title")}. ${t("routes:loading.body")}`}>
        <ActivityIndicator color={c.accentMark} />
        <Text variant="bodyStrong" align="center">{t("routes:loading.title")}</Text>
        <Text tone="muted" align="center">{t("routes:loading.body")}</Text>
      </View>
    );
  }
  if (state.kind === "loops") return <Loops {...p} loops={state.loops} selected={state.selected} heading={heading} />;
  if (state.kind === "problem") {
    const words = problemText(state.problem);
    return <Message heading={heading} icon={state.problem === "offline" ? <WifiOff size={28} color={c.textMuted} /> : <RouteIcon size={28} color={c.textMuted} />} title={words.title} body={words.body} />;
  }
  if (state.kind === "location") {
    const words = locationText(state.access);
    return <Message heading={heading} icon={<MapPin size={28} color={c.textMuted} />} title={words.title} body={words.body} />;
  }
  return <Choose {...p} />;
}

/** The state's buttons, pinned under the scrolling content. */
export function SuggestRouteActions(p: SuggestProps) {
  const { state } = p;
  if (state.kind === "loading") return null;
  if (state.kind === "choose") return <Button label={t("routes:sheet.find")} onPress={p.onFind} />;
  if (state.kind === "loops") {
    return (
      <View style={{ gap: space.sm }}>
        <Button label={t("routes:sheet.follow")} onPress={p.onFollow} />
        <Button label={t("routes:sheet.notNow")} variant="ghost" onPress={p.onDismiss} />
      </View>
    );
  }
  if (state.kind === "location") {
    const settings = locationText(state.access).settings;
    return (
      <View style={{ gap: space.sm }}>
        {settings ? <Button label={t("routes:location.settings")} onPress={p.onSettings} /> : null}
        <Button label={t("routes:sheet.close")} variant={settings ? "ghost" : "secondary"} onPress={p.onDismiss} />
      </View>
    );
  }
  const action = problemAction(state.problem);
  if (action === "close") return <Button label={t("routes:sheet.close")} variant="secondary" onPress={p.onDismiss} />;
  return (
    <View style={{ gap: space.sm }}>
      <Button label={action === "retry" ? t("routes:sheet.tryAgain") : t("routes:sheet.otherDistance")} onPress={action === "retry" ? p.onFind : p.onBack} />
      <Button label={t("routes:sheet.notNow")} variant="ghost" onPress={p.onDismiss} />
    </View>
  );
}

function Choose({ unit, choices, distanceM, onDistance }: SuggestProps) {
  return (
    <View style={{ gap: space.lg }}>
      <Text tone="muted">{t("routes:sheet.intro")}</Text>
      <View style={{ gap: space.sm }}>
        <Text variant="label">{t("routes:sheet.distance")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {choices.map((m) => (
            <Chip key={m} label={routeDistance(m, unit)} selected={m === distanceM} onPress={() => onDistance(m)} />
          ))}
        </View>
      </View>
      <Text variant="caption" tone="muted">{privacyLine(unit)}</Text>
    </View>
  );
}

function Loops({ loops, selected, unit, onSelect, heading }: SuggestProps & { loops: RouteLoop[]; selected: number; heading: React.RefObject<Heading | null> }) {
  const c = useColours();
  const dark = useScheme() === "dark";
  const rows = loopRows(loops, unit);
  // Said once when the routes arrive, after the heading that focus moves to. Choosing another row says itself (radio).
  const { region } = useAnnounce(routesFoundSpoken(rows, 0));
  return (
    <View style={{ gap: space.lg }}>
      <View ref={heading} accessible accessibilityRole="header">
        <Text variant="bodyStrong">{t("routes:loops.title", { count: loops.length })}</Text>
      </View>
      {region}
      <LoopsMap loops={loops.map((l) => l.points)} selected={selected} dark={dark} label={mapLabel(rows, selected)} quiet={c.textMuted} numbered />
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
                <Text variant="bodyStrong" style={{ color: on ? c.accentText : c.text }}>{row.title}</Text>
                <Text variant="caption" tone="muted">{row.detail}</Text>
              </View>
              {on ? <Check size={20} color={c.accentText} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" tone="muted">{t("routes:loops.guide")}</Text>
    </View>
  );
}

function Message({ icon, title, body, heading }: { icon: React.ReactNode; title: string; body: string; heading: React.RefObject<Heading | null> }) {
  return (
    <View style={{ alignItems: "center", gap: space.md, paddingTop: space.lg }}>
      {icon}
      <View ref={heading} accessible accessibilityRole="header">
        <Text variant="heading" align="center">{title}</Text>
      </View>
      <Text tone="muted" align="center">{body}</Text>
    </View>
  );
}
