// The drawing parts of Suggest a route on the run screens: the entry, the chosen route and the live guide. They take
// everything as props and reach no account, location, storage or links, so the development preview draws them as they
// are (fourcore://dev/route-suggest). The data parts that feed them are in SuggestRoute.tsx.
import { t } from "@/lib/i18n";
import type { RouteLoop } from "@4core/core/route-suggest";
import { spokenLine } from "@4core/core/spoken-text";
import { ChevronDown, ChevronRight, ChevronUp, Route as RouteIcon, X } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { haptic } from "@/lib/haptics";
import { immersive, radius, space, Text, touch } from "@/ui";
import { LoopsMap } from "./LoopsMap";

/** Text on the run screens is capped like the music panel's, so the guide never takes the figures' room. */
export const TEXT_CAP = 1.3;

const rowStyle = { minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.md, paddingStart: space.lg, borderRadius: radius.card, borderCurve: "continuous", backgroundColor: immersive.surface } as const;

export function EntryButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("routes:entry.suggest")}
      accessibilityHint={t("routes:entry.hint")}
      style={({ pressed }) => ({ ...rowStyle, paddingEnd: space.lg, paddingVertical: space.sm, opacity: pressed ? 0.8 : 1 })}
    >
      <RouteIcon size={18} color={immersive.accent} />
      <Text variant="label" style={{ flex: 1, color: immersive.text }}>{t("routes:entry.suggest")}</Text>
      <ChevronRight size={18} color={immersive.muted} />
    </Pressable>
  );
}

/** The chosen route on the start screen: one row, its distance and how far its start is, with Clear. */
export function ChosenRouteRow({ line, onClear }: { line: string; onClear: () => void }) {
  return (
    <View style={{ ...rowStyle, paddingVertical: space.xs }}>
      <RouteIcon size={18} color={immersive.accent} />
      <Text variant="label" style={{ flex: 1, minWidth: 0, color: immersive.text }}>{line}</Text>
      <Pressable onPress={() => { haptic.selection(); onClear(); }} accessibilityRole="button" accessibilityLabel={t("routes:entry.clearLabel")} style={({ pressed }) => ({ width: touch, height: touch, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
        <X size={18} color={immersive.text} />
      </Pressable>
    </View>
  );
}

export function GuideCard({ distance, points, shown, held = false, onToggle, showsMe = false }: { distance: string; points: RouteLoop["points"]; shown: boolean; held?: boolean; onToggle: () => void; showsMe?: boolean }) {
  const Icon = shown ? ChevronUp : ChevronDown;
  const heading = t("routes:guide.heading", { distance });
  return (
    <View style={{ backgroundColor: immersive.surface, borderRadius: radius.card, borderCurve: "continuous", paddingHorizontal: space.md, paddingBottom: shown ? space.sm : 0, gap: space.xs }}>
      {held ? (
        // No room for the map: still one row, which says why in place of the heading (read with it), and is not a button.
        // Its measured height goes into the give-way rule like any other (runGiveWayWithGuide).
        <View accessible accessibilityLabel={spokenLine(heading, t("routes:guide.held"))} style={{ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <RouteIcon size={18} color={immersive.muted} />
          <Text variant="label" maxFontSizeMultiplier={TEXT_CAP} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flex: 1, color: immersive.muted }}>{t("routes:guide.held")}</Text>
        </View>
      ) : (
        <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel={shown ? t("routes:guide.hideLabel") : t("routes:guide.showLabel")} accessibilityState={{ expanded: shown }} style={{ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <RouteIcon size={18} color={immersive.accent} />
          <Text variant="label" maxFontSizeMultiplier={TEXT_CAP} numberOfLines={1} style={{ flex: 1, color: immersive.text }}>{heading}</Text>
          <Text variant="caption" maxFontSizeMultiplier={TEXT_CAP} numberOfLines={1} style={{ color: immersive.muted }}>{shown ? t("routes:guide.hide") : t("routes:guide.show")}</Text>
          <Icon size={18} color={immersive.muted} />
        </Pressable>
      )}
      {shown ? <LoopsMap loops={[points]} height={120} dark showsMe={showsMe} label={t("routes:guide.mapLabel", { distance })} quiet={immersive.muted} textCap={TEXT_CAP} /> : null}
    </View>
  );
}
