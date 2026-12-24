import { t } from "@/lib/i18n";
import { localDateKey } from "@4core/core/data";
import { copyMenu, dayLabel, draftsFromEntries, SLOTS, type Slot } from "@4core/core/fuel";
import { fmtInt } from "@4core/core/simple";
import { useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { LogDayTag } from "@/components/fuel/DaySelector";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useFoodLog } from "@/data/fuel";
import { useLogDay } from "@/lib/fuel-day";
import { openConfirm } from "@/lib/log-draft";
import { useFormat } from "@/lib/units";
import { ChevronRight, radius, SegmentedControl, space, Text, useColours } from "@/ui";

/** Copy any past meal into a slot today. Opens the confirm sheet so each item can be changed first. */
export default function CopySheet() {
  const fmt = useFormat();
  const c = useColours();
  const params = useLocalSearchParams<{ slot?: Slot }>();
  const [slot, setSlot] = useState<Slot>(params.slot ?? "breakfast");
  const food = useFoodLog();
  const today = localDateKey();
  // The day it copies to: today, or yesterday when opened from Fuel on yesterday (FEATURES.fuelPastDay).
  const day = useLogDay();
  // That day's meal in this slot is left out (copyMenu in core): today's, as on main, or yesterday's.
  const { meals, empty } = useMemo(() => copyMenu(food.data ?? [], today, slot, 14, day), [food.data, today, slot, day]);
  const label = SLOTS.find((s) => s.id === slot)?.label ?? "";
  return (
    <SheetScreen title={t("screens:log.copy.copyTo", { label })} subtitle={t("screens:log.copy.pickAnyMealFromThe")}>
      <LogDayTag day={day} today={today} />
      <SegmentedControl role="choice" options={SLOTS.map((s) => ({ value: s.id, label: s.label }))} value={slot} onChange={setSlot} />
      {/* Today's meals count, but not the meal it copies into (copyMenu in core). Nothing is said while loading. */}
      {empty && !food.isPending ? <Text tone="muted">{empty === "only-this-meal" ? t("screens:log.copy.onlyThisMeal") : t("screens:log.copy.nothingLoggedInTheLast")}</Text> : null}
      {meals.map((m) => (
        <Pressable
          key={`${m.date}-${m.slot}`}
          onPress={() => openConfirm({ drafts: draftsFromEntries(m.entries, "copy"), meal: slot, date: day })}
          accessibilityRole="button"
          accessibilityLabel={`${dayLabel(m.date, today)} ${m.label}: ${m.entries.map((e) => e.name).join(", ")}. ${fmt.energy(m.kcal)}`}
          style={({ pressed }) => [{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="label" tone="muted">{dayLabel(m.date, today)} · {m.label}</Text>
            <Text variant="bodyStrong" numberOfLines={2}>{m.entries.map((e) => e.name).join(", ")}</Text>
            <Text variant="caption" tone="muted">{t("screens:log.copy.gProtein", { energy: fmt.energy(m.kcal), protein: fmtInt(m.protein) })}</Text>
          </View>
          <ChevronRight size={18} color={c.textMuted} />
        </Pressable>
      ))}
    </SheetScreen>
  );
}
