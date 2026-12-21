import { t } from "@/lib/i18n";
import { checkTarget, series } from "@4core/core/body-metrics";
import { EATING_HELP } from "@4core/core/coach";
import { localDateKey } from "@4core/core/data";
import { dayNumber } from "@4core/core/days";
import { formatDate } from "@4core/core/i18n";
import { userProfileFromRow } from "@4core/core/game-replay";
import { formatWeight, weightToKg, weightValue } from "@4core/core/units";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useAge, useBodyEntries, useSaveBodyTarget } from "@/data/body";
import { useProfile } from "@/data/queries";
import { useUnits } from "@/lib/prefs";
import { Button, Chip, radius, space, Text, TextField, useColours, useToast } from "@/ui";

const WEEKS = [8, 12, 16, 24, 36, 52] as const;
const addDays = (date: string, n: number) => new Date((dayNumber(date) + n) * 86_400_000).toISOString().slice(0, 10);
const dateText = (date: string) => formatDate(new Date(`${date}T12:00:00`), { day: "numeric", month: "short", year: "numeric" });

/**
 * A target weight and, if the member likes, a date. Very low targets and under-18 weight loss are refused kindly, with
 * the coach’s support line. A date that needs more than about 1% a week offers the soonest one that works.
 */
export default function BodyTargetSheet() {
  const c = useColours();
  const toast = useToast();
  const age = useAge();
  const unit = useUnits().weight;
  const today = localDateKey();
  const { data: profile } = useProfile();
  const current = series(useBodyEntries().data ?? [], "weight").at(-1)?.value ?? (profile?.weight_kg ? Number(profile.weight_kg) : null);
  const held = profile?.target_weight_kg != null ? Number(profile.target_weight_kg) : null;
  const [text, setText] = useState(held === null ? "" : String(weightValue(held, unit, 1)));
  const [date, setDate] = useState<string | null>(profile?.target_date ?? null);
  const save = useSaveBodyTarget();
  const typed = text.trim() === "" ? null : Number(text.replace(",", "."));
  const targetKg = typed === null || !Number.isFinite(typed) ? null : Math.round(weightToKg(typed, unit) * 10) / 10;
  const p = profile ? userProfileFromRow(profile) : null;
  const check = p && targetKg !== null ? checkTarget({ goal: p.goal, targetKg, targetDate: date, currentKg: current, heightCm: p.heightCm || null, age, today }) : null;
  const refusal = check && !check.ok ? check : null;

  const done = (msg: string) => { toast(msg); router.back(); };
  const fail = () => toast(t("screens:body.add.couldNotSave"), "error");

  return (
    <SheetScreen numberPad
      title={t("screens:body.goal.title")}
      subtitle={t("screens:body.goal.subtitle")}
      footer={
        <>
          <Button label={t("screens:body.goal.save")} disabled={!check?.ok} loading={save.isPending} onPress={() => targetKg !== null && save.mutate({ targetKg, targetDate: date }, { onSuccess: () => done(t("screens:body.goal.saved")), onError: fail })} />
          {held !== null ? <Button label={t("screens:body.goal.clear")} variant="ghost" onPress={() => save.mutate({ targetKg: null, targetDate: null }, { onSuccess: () => router.back(), onError: fail })} /> : null}
        </>
      }
    >
      <TextField
        label={t("screens:body.goal.weight", { unit })}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        returnKeyType="done"
        maxLength={5}
        error={refusal && !refusal.support ? refusal.message : null}
      />
      <Text variant="label" tone="muted">{t("screens:body.goal.when")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Chip label={t("screens:body.goal.noDate")} selected={date === null} onPress={() => setDate(null)} />
        {WEEKS.map((w) => {
          const d = addDays(today, w * 7);
          return <Chip key={w} label={t("screens:body.goal.weeks", { count: w })} selected={date === d} onPress={() => setDate(d)} />;
        })}
      </View>
      {date ? <Text tone="muted">{dateText(date)}</Text> : null}
      {check?.ok && check.perWeekKg !== null ? <Text tone="muted">{t("screens:body.goal.pace", { weight: formatWeight(Math.abs(check.perWeekKg), unit, 2) })}</Text> : null}
      {refusal?.reason === "too-fast" && refusal.soonest ? (
        <View style={{ gap: space.sm }}>
          <Text tone="muted">{t("screens:body.goal.soonest", { date: dateText(refusal.soonest) })}</Text>
          <Button variant="secondary" label={t("screens:body.goal.useSoonest", { date: dateText(refusal.soonest) })} onPress={() => setDate(refusal.soonest!)} />
        </View>
      ) : null}
      {refusal?.support ? (
        <View style={{ gap: space.sm, padding: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.borderStrong }}>
          <Text variant="bodyStrong">{refusal.message}</Text>
          <Text tone="muted">{t("screens:body.goal.support")}</Text>
          {EATING_HELP.map((h) => (
            <Pressable key={h.name} onPress={() => void Linking.openURL(h.url)} accessibilityRole="link" accessibilityLabel={`${h.name}. ${h.how}`} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Text variant="label" style={{ color: c.accentText }}>{h.name}</Text>
              <Text variant="caption" tone="muted">{h.how}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </SheetScreen>
  );
}
