// Fuel's day selector (FEATURES.fuelPastDay, a proposal): step back and forward a day, back to today in one tap, never
// past today. The rules and words are packages/core/src/fuel-past-day.ts; this only draws them.
import { t } from "@/lib/i18n";
import { canStep, dayLine, daySelectorValue, daySubtitle, dayTitle, logToLabel, mealHint } from "@4core/core/fuel-past-day";
import { usePlusLogToday } from "@/lib/plus-log-today";
import { FEATURES } from "@/lib/features";
import { CalendarDays, X } from "lucide-react-native";
import { Pressable, useWindowDimensions, View } from "react-native";
import { haptic } from "@/lib/haptics";
import { ChevronLeft, ChevronRight, IconButton, radius, space, Text, touch, useColours } from "@/ui";

type Props = {
  day: string;
  today: string;
  /** The line under the title on today: the long date and the goal, as Fuel shows it on main. */
  todayLine: string;
  /** False while the day is loading or did not load: its line (what can be done on it) waits, and the bar shrinks to Back to today. */
  loaded?: boolean;
  onChange: (day: string | null) => void;
  onStep: (by: -1 | 1) => void;
  hint: boolean;
  onDismissHint: () => void;
};

export function DaySelector({ day, today, todayLine, loaded = true, onChange, onStep, hint, onDismissHint }: Props) {
  const c = useColours();
  const isToday = day === today;
  const back = canStep(day, today, -1);
  const forward = canStep(day, today, 1);
  const line = dayLine(day, today);
  // At large text sizes the line and “Back to today” stack, so neither is squeezed into a narrow column.
  const stack = useWindowDimensions().fontScale >= 1.35;
  const step = (by: -1 | 1) => {
    haptic.selection();
    onStep(by);
  };
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <IconButton icon={<ChevronLeft size={22} color={c.text} />} label={t("fuelPastDay:selector.previous")} onPress={() => step(-1)} disabled={!back} size={44} />
        {/* One element for a screen reader: the day, with swipe up and down for the next and previous day. */}
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t("fuelPastDay:selector.label")}
          accessibilityValue={{ text: daySelectorValue(day, today) }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === "increment" && forward) onStep(1);
            if (e.nativeEvent.actionName === "decrement" && back) onStep(-1);
          }}
          style={{ flex: 1, minWidth: 0, alignItems: "center" }}
        >
          <Text variant="heading" align="center">{dayTitle(day, today)}</Text>
          {isToday || daySubtitle(day, today) ? <Text variant="caption" tone="muted" align="center">{isToday ? todayLine : daySubtitle(day, today)}</Text> : null}
        </View>
        <IconButton icon={<ChevronRight size={22} color={c.text} />} label={t("fuelPastDay:selector.next")} onPress={() => step(1)} disabled={!forward} size={44} />
      </View>

      {line ? (
        <View style={[{ borderRadius: radius.inner, backgroundColor: c.accentSoft, paddingStart: space.lg, paddingEnd: space.sm, paddingVertical: space.xs }, stack ? { alignItems: "flex-start" } : { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }, !loaded && { alignSelf: "center", paddingStart: space.sm }]}>
          {loaded ? <Text variant="caption" style={[{ paddingVertical: space.sm }, stack ? { paddingEnd: space.sm } : { flex: 1 }]}>{line}</Text> : null}
          <Pressable
            onPress={() => {
              haptic.selection();
              onChange(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={t("fuelPastDay:selector.backToToday")}
            hitSlop={4}
            style={({ pressed }) => [{ minHeight: touch, justifyContent: "center", paddingHorizontal: stack ? 0 : space.md }, pressed && { opacity: 0.6 }]}
          >
            <Text variant="label" tone="accent">{t("fuelPastDay:selector.backToToday")}</Text>
          </Pressable>
        </View>
      ) : null}

      {hint ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>{t("fuelPastDay:hint.text")}</Text>
          <IconButton icon={<X size={16} color={c.textMuted} />} label={t("fuelPastDay:hint.dismiss")} onPress={onDismissHint} variant="plain" size={44} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * On a log sheet that writes to an earlier day: which day, plainly, at the top (“Adding to yesterday”, or “Changing
 * yesterday” for an entry already there). Nothing for today, and nothing with the feature off.
 */
export function LogDayTag({ day, today, mode = "add" }: { day: string; today: string; mode?: "add" | "change" }) {
  // From + Log opened while Fuel showed an earlier day, a sheet adding to today says so (usePlusLogToday: off, false).
  const viaPlusLog = usePlusLogToday();
  const label = FEATURES.fuelPastDay ? logToLabel(day, today, mode, viaPlusLog) : null;
  return label ? <LogDayTagView label={label} /> : null;
}

/** Under the meal choices on a food sheet for an earlier day: the meal can be changed. Nothing for today, or flag off. */
export function PastDayMealHint({ day, today }: { day: string; today: string }) {
  const hint = FEATURES.fuelPastDay ? mealHint(day, today) : null;
  return hint ? <Text variant="caption" tone="muted">{hint}</Text> : null;
}

/** The tag itself, for the preview (app/dev/fuel-past-day-sheet.tsx), which shows it with the feature off. */
export function LogDayTagView({ label }: { label: string }) {
  const c = useColours();
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={label} style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 32, borderRadius: radius.pill, backgroundColor: c.accentSoft, paddingHorizontal: space.md }}>
      <CalendarDays size={16} color={c.accentText} />
      <Text variant="label" tone="accent">{label}</Text>
    </View>
  );
}

/**
 * At the top of + Log when it is opened from Fuel on yesterday: + Log adds to today (it also starts workouts and logs
 * sleep and weight), with one tap to add food to yesterday instead.
 */
export function PlusLogDayLine({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const c = useColours();
  return (
    <View style={{ gap: space.xs, borderRadius: radius.inner, backgroundColor: c.accentSoft, paddingHorizontal: space.md, paddingVertical: space.md }}>
      {/* The statement in the text colour, so the action is the one purple thing on the line. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <CalendarDays size={16} color={c.text} />
        <Text variant="label">{text}</Text>
      </View>
      <Pressable
        onPress={() => {
          haptic.selection();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={action}
        // Compact on the line; the touch area reaches the app's 48 points through the pill's padding.
        hitSlop={{ top: space.md, bottom: space.md, left: space.sm, right: space.sm }}
        style={({ pressed }) => [{ alignSelf: "flex-start", paddingStart: 16 + space.sm }, pressed && { opacity: 0.6 }]}
      >
        <Text variant="label" style={{ textDecorationLine: "underline", color: c.accentText }}>{action}</Text>
      </Pressable>
    </View>
  );
}
