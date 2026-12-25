import { t } from "@/lib/i18n";
import { YouthTargetError } from "@4core/api";
import { checkTarget, isYouth, series, targetKindOf, targetKinds, youthTargetRefusal, type TargetKind } from "@4core/core/body-metrics";
import { targetCheckIn } from "@4core/core/body-units";
import { EATING_HELP } from "@4core/core/coach";
import { localDateKey } from "@4core/core/data";
import { dayNumber } from "@4core/core/days";
import { formatDate } from "@4core/core/i18n";
import { userProfileFromRow } from "@4core/core/game-replay";
import { formatWeight, weightToKg, weightValue } from "@4core/core/units";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { AccessibilityInfo, Linking, Platform, Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useAge, useBodyEntries, useSaveBodyTarget } from "@/data/body";
import { useProfile } from "@/data/queries";
import { useReduceMotion } from "@/lib/motion";
import { useUnits } from "@/lib/prefs";
import { Button, Chip, radius, space, Text, TextField, useColours, useToast, type KeyboardScrollRef } from "@/ui";
import { spokenLine } from "@4core/core/spoken-text";

const WEEKS = [8, 12, 16, 24, 36, 52] as const;
const addDays = (date: string, n: number) => new Date((dayNumber(date) + n) * 86_400_000).toISOString().slice(0, 10);
const dateText = (date: string) => formatDate(new Date(`${date}T12:00:00`), { day: "numeric", month: "short", year: "numeric" });

/**
 * A target weight and, if the member likes, a date. Under 18s choose No target, Gain weight or Maintain weight: weight
 * loss is never offered, and the refusal below stays only as a fallback. Very low targets are refused kindly, with the
 * coach’s support line. A date that needs more than about 1% a week offers the soonest one that works.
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
  const youth = isYouth(age);
  const [kind, setKind] = useState<TargetKind>(() => targetKindOf(held, current));
  const typed = text.trim() === "" ? null : Number(text.replace(",", "."));
  const typedKg = typed === null || !Number.isFinite(typed) ? null : Math.round(weightToKg(typed, unit) * 10) / 10;
  // Under 18s pick a kind: keeping steady is the current weight with no date, and No target saves nothing.
  const targetKg = !youth ? typedKg : kind === "maintain" ? current : kind === "gain" ? typedKg : null;
  const targetDate = youth && kind !== "gain" ? null : date;
  const p = profile ? userProfileFromRow(profile) : null;
  const check = p && targetKg !== null ? targetCheckIn(checkTarget({ goal: p.goal, targetKg, targetDate, currentKg: current, heightCm: p.heightCm || null, age, today }), unit) : null;
  // The database checks against its newest weigh-in, which can be newer than the phone's. Its refusal of an under
  // 18's target shows core's refusal box, as checkTarget's would; any change to the answer clears it.
  const [refusedBySave, setRefusedBySave] = useState<ReturnType<typeof youthTargetRefusal> | null>(null);
  const refusal = refusedBySave ?? (check && !check.ok ? check : null);
  const edit = <T,>(set: (v: T) => void) => (v: T) => { setRefusedBySave(null); set(v); };

  const done = (msg: string) => { toast(msg); router.back(); };
  // A refused save is told, as the toast it replaces was: read out on iOS, and a polite live region on the box on
  // Android (announceForAccessibility is deprecated there from Android 16). Only a refused save: the sheet's own check,
  // which shows the same box as the member types, is never announced. Move to useAnnounce once PR #99 merges.
  // The box is then scrolled into view: on a small phone it opens under the pinned Save.
  const reduceMotion = useReduceMotion();
  const scrollRef = useRef<KeyboardScrollRef | null>(null);
  const bringIntoView = useRef(false);
  const fail = (error: unknown) => {
    if (!(error instanceof YouthTargetError)) return toast(t("screens:body.add.couldNotSave"), "error");
    const refused = youthTargetRefusal();
    setRefusedBySave(refused);
    bringIntoView.current = true;
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(refused.message);
  };
  const boxShown = () => {
    if (!bringIntoView.current) return;
    bringIntoView.current = false;
    scrollRef.current?.scrollToEnd({ animated: !reduceMotion });
  };

  return (
    <SheetScreen numberPad scrollRef={scrollRef}
      title={t("screens:body.goal.title")}
      subtitle={t(youth ? "screens:body.goal.youthSubtitle" : "screens:body.goal.subtitle")}
      footer={
        <>
          {youth && kind === "none" ? (
            <Button label={t("screens:body.goal.save")} disabled={held === null} loading={save.isPending} onPress={() => save.mutate({ targetKg: null, targetDate: null }, { onSuccess: () => router.back(), onError: fail })} />
          ) : (
            <Button label={t("screens:body.goal.save")} disabled={!check?.ok || refusedBySave !== null} loading={save.isPending} onPress={() => targetKg !== null && save.mutate({ targetKg, targetDate }, { onSuccess: () => done(t("screens:body.goal.saved")), onError: fail })} />
          )}
          {held !== null && !youth ? <Button label={t("screens:body.goal.clear")} variant="ghost" onPress={() => save.mutate({ targetKg: null, targetDate: null }, { onSuccess: () => router.back(), onError: fail })} /> : null}
        </>
      }
    >
      {youth ? (
        <>
          <Text variant="label" tone="muted">{t("screens:body.goal.kind")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {targetKinds(age).map((k) => (
              <Chip key={k} label={t(`screens:body.goal.kind${k === "none" ? "None" : k === "gain" ? "Gain" : "Maintain"}`)} selected={kind === k} onPress={() => edit(setKind)(k)} />
            ))}
          </View>
          {kind === "maintain" ? <Text tone="muted">{current === null ? t("screens:body.goal.maintainNoWeight") : t("screens:body.goal.maintainAt", { weight: formatWeight(current, unit, 1) })}</Text> : null}
        </>
      ) : null}
      {!youth || kind === "gain" ? (
      <>
      <TextField
        label={t("screens:body.goal.weight", { unit })}
        value={text}
        onChangeText={edit(setText)}
        keyboardType="decimal-pad"
        returnKeyType="done"
        maxLength={5}
        error={refusal && !refusal.support ? refusal.message : null}
      />
      <Text variant="label" tone="muted">{t("screens:body.goal.when")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Chip label={t("screens:body.goal.noDate")} selected={date === null} onPress={() => edit(setDate)(null)} />
        {WEEKS.map((w) => {
          const d = addDays(today, w * 7);
          return <Chip key={w} label={t("screens:body.goal.weeks", { count: w })} selected={date === d} onPress={() => edit(setDate)(d)} />;
        })}
      </View>
      {date ? <Text tone="muted">{dateText(date)}</Text> : null}
      </>
      ) : null}
      {check?.ok && check.perWeekKg !== null ? <Text tone="muted">{t("screens:body.goal.pace", { weight: formatWeight(Math.abs(check.perWeekKg), unit, 2) })}</Text> : null}
      {refusal?.reason === "too-fast" && refusal.soonest ? (
        <View style={{ gap: space.sm }}>
          <Text tone="muted">{t("screens:body.goal.soonest", { date: dateText(refusal.soonest) })}</Text>
          <Button variant="secondary" label={t("screens:body.goal.useSoonest", { date: dateText(refusal.soonest) })} onPress={() => setDate(refusal.soonest!)} />
        </View>
      ) : null}
      {refusal?.support ? (
        <View onLayout={boxShown} accessibilityLiveRegion={refusedBySave ? "polite" : "none"} style={{ gap: space.sm, padding: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.borderStrong }}>
          <Text variant="bodyStrong">{refusal.message}</Text>
          <Text tone="muted">{t("screens:body.goal.support")}</Text>
          {EATING_HELP.map((h) => (
            <Pressable key={h.name} onPress={() => void Linking.openURL(h.url)} accessibilityRole="link" accessibilityLabel={spokenLine(h.name, h.how)} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
              <Text variant="label" style={{ color: c.accentText }}>{h.name}</Text>
              <Text variant="caption" tone="muted">{h.how}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </SheetScreen>
  );
}
