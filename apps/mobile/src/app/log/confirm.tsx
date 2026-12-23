import { t } from "@/lib/i18n";
import { draftEdited, draftErrors, draftNutrients, draftToEntry, ownVersionOf, portionLabel, slotLabel, slotOf, type FoodDraft } from "@4core/core/fuel";
import { clockTime } from "@4core/core/fuel";
import type { MealType } from "@4core/core/log";
import { fmtInt } from "@4core/core/simple";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { Check, ChevronDown, ChevronUp } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { localDateKey } from "@4core/core/data";
import { LogDayTag } from "@/components/fuel/DaySelector";
import { DraftEditor } from "@/components/fuel/DraftEditor";
import { MealChips } from "@/components/fuel/MealChips";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useFoodLoggedToast } from "@/components/fuel/useKeepStreakLine";
import { useFuelActions } from "@/data/fuel";
import { useLoggedTo, writeAllowed } from "@/lib/fuel-day";
import { usePendingLog } from "@/lib/log-draft";
import { useFormat } from "@/lib/units";
import { Button, radius, space, Text, useColours, useToast } from "@/ui";

/**
 * Edit before saving. Every food (search, barcode, saved, recent, copied) opens here, so the portion, unit, name
 * and macros can be changed first. Edits to a shared food are saved as the member's own version.
 */
export default function ConfirmScreen() {
  const fmt = useFormat();
  const c = useColours();
  const toast = useToast();
  const pending = usePendingLog();
  const actions = useFuelActions();
  const loggedTo = useLoggedTo();
  const loggedToast = useFoodLoggedToast();
  const [drafts, setDrafts] = useState<FoodDraft[]>(pending?.drafts ?? []);
  const [included, setIncluded] = useState<Set<string>>(new Set(pending?.drafts.map((d) => d.key)));
  const [open, setOpen] = useState<string | null>(pending?.drafts.length === 1 ? (pending.drafts[0]?.key ?? null) : null);
  const [meal, setMeal] = useState<MealType>(pending?.meal ?? "snacks");

  useEffect(() => {
    if (!pending) router.back();
  }, [pending]);
  if (!pending) return null;

  const editing = pending.editing;
  const chosen = drafts.filter((d) => included.has(d.key));
  const invalid = chosen.some((d) => draftErrors(d).name || draftErrors(d).amount);
  const kcal = chosen.reduce((n, d) => n + draftNutrients(d).kcal, 0);
  const label = slotLabel(slotOf(meal));

  const save = () => {
    if (invalid || chosen.length === 0) return;
    const time = editing?.time ?? clockTime(new Date());
    if (editing) {
      const d = chosen[0]!;
      const entry = { ...draftToEntry(d, { id: editing.id, date: editing.date, time, meal }), source: editing.source, pts: editing.pts, ...(draftEdited(d) || editing.edited ? { edited: true } : {}) };
      // Checked at the moment of saving (Fuel past day): an edit to a day that midnight has closed is not saved, and
      // the member is told. Always saved with the feature off, as on main.
      if (actions.updateFood(entry)) toast(t("screens:log.confirm.saved"));
    } else {
      const ownFoods: Array<{ id: string; food: NonNullable<ReturnType<typeof ownVersionOf>> }> = [];
      const add = (date: string) => {
        const entries = chosen.map((d) => {
          const own = ownVersionOf(d);
          let draft = d;
          if (own) {
            const id = randomUUID();
            ownFoods.push({ id, food: own });
            draft = { ...d, foodId: `saved:${id}` };
          }
          return draftToEntry(draft, { id: randomUUID(), date, time, meal });
        });
        // Checked just before (writeAllowed below), so it is written, with the toast and its Undo (afterLog in core).
        // Fuel past day: “today’s Snacks” from + Log opened while Fuel shows an earlier day; else the meal, as on main.
        // The toast and streak line as on main (useFoodLoggedToast), told the day really written.
        const to = loggedTo(label, date);
        actions.logFood(entries, ownFoods, loggedToast({ names: entries.map((e) => e.name), kinds: entries.map((e) => e.kind), label: to, loggedOn: date, ids: entries.map((e) => e.id) }));
        router.dismissAll();
      };
      // If midnight passed while the sheet was open and its day can no longer be changed, nothing is written: the
      // member is offered what is now yesterday instead, or keeps the sheet as it is (Fuel past day only).
      if (writeAllowed(pending.date, add)) add(pending.date);
      return;
    }
    router.dismissAll();
  };

  const toggle = (key: string) => setIncluded((s) => {
    const next = new Set(s);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });

  return (
    <SheetScreen numberPad
      title={editing ? t("screens:log.confirm.editFood") : t("screens:log.confirm.addTo", { label })}
      subtitle={drafts.length > 1 ? t("screens:log.confirm.ofItems", { chosen: chosen.length, drafts: drafts.length, energy: fmt.energy(kcal) }) : `${fmt.energy(kcal)}`}
      footer={<Button label={editing ? t("screens:log.confirm.saveChanges") : chosen.length > 1 ? t("screens:log.confirm.addItemsTo", { chosen: chosen.length, label }) : t("screens:log.confirm.addTo", { label })} onPress={save} disabled={invalid || chosen.length === 0} />}
    >
      {/* Which day it goes to, when that is not today (Fuel past day). Nothing for today, as before. */}
      <LogDayTag day={editing?.date ?? pending.date} today={localDateKey()} mode={editing ? "change" : "add"} />
      <MealChips value={meal} onChange={setMeal} />
      {drafts.length === 1 && pending.labels?.[drafts[0]!.key] ? <Text variant="caption" style={{ color: c.accentText }}>{pending.labels[drafts[0]!.key]}</Text> : null}
      {drafts.length === 1 ? (
        <DraftEditor draft={drafts[0]!} onChange={(d) => setDrafts([d])} />
      ) : (
        drafts.map((d) => {
          const on = included.has(d.key);
          const expanded = open === d.key;
          return (
            <View key={d.key} style={{ borderRadius: radius.inner, backgroundColor: c.surface2, padding: space.md, gap: space.md, opacity: on ? 1 : 0.55 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <Pressable onPress={() => toggle(d.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t("screens:log.confirm.include", { name: d.name })} hitSlop={8} style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? c.accentMark : c.borderStrong, backgroundColor: on ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
                  {on ? <Check size={16} color={c.onAccent} strokeWidth={3} /> : null}
                </Pressable>
                <Pressable onPress={() => setOpen(expanded ? null : d.key)} accessibilityRole="button" accessibilityLabel={`${d.name}, ${portionLabel(d)}, ${fmt.energy(draftNutrients(d).kcal)}`} accessibilityHint={expanded ? t("screens:log.confirm.closesTheEditor") : t("screens:log.confirm.opensItToEdit")} style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="bodyStrong" numberOfLines={2}>{d.name}</Text>
                    <Text variant="caption" tone="muted">{portionLabel(d)}{d.unit === "serving" && d.amount !== 1 ? ` × ${d.amount}` : ""} · {fmt.energy(draftNutrients(d).kcal)}</Text>
                    {pending.labels?.[d.key] ? <Text variant="caption" style={{ color: c.accentText }}>{pending.labels[d.key]}</Text> : null}
                  </View>
                  {expanded ? <ChevronUp size={20} color={c.textMuted} /> : <ChevronDown size={20} color={c.textMuted} />}
                </Pressable>
              </View>
              {expanded ? <DraftEditor draft={d} onChange={(next) => setDrafts((all) => all.map((x) => (x.key === d.key ? next : x)))} /> : null}
            </View>
          );
        })
      )}
    </SheetScreen>
  );
}
