import { t } from "@/lib/i18n";
import { ageOn } from "@4core/core/game-replay";
import { chosenSessionMinutes, engineSetsBand, readEngineSetup } from "@4core/core/onboarding-flow";
import { planReasoning, type PlanDetails } from "@4core/core/train";
import type { Split } from "@4core/core/training-plan";
import type { PlanFix } from "@4core/core/band-shortfall";
import { Alert, Linking, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useApplyPlanFix, usePlanShortfall } from "@/data/goal-plan";
import { useActivePlan, useProfile } from "@/data/queries";
import { Button, Card, radius, space, Text, useColours, useToast } from "@/ui";

/** Why this plan: the training engine's reasoning, in plain words. */
export default function WhyPlanSheet() {
  const c = useColours();
  const plan = useActivePlan();
  const profile = useProfile();
  const short = usePlanShortfall(plan.data);
  const fix = useApplyPlanFix();
  const toast = useToast();
  const apply = (f: PlanFix, replaceOwn = false) =>
    fix.mutate({ fix: f, replaceOwn }, {
      onSuccess: (r) => {
        if (r.kind === "ask") {
          Alert.alert(t("screens:app.whyPlan.replaceYourOwnPlan"), t("screens:app.whyPlan.aNewPlanIsMade"), [
            { text: t("screens:app.whyPlan.cancel"), style: "cancel" },
            { text: t("screens:app.whyPlan.replace"), onPress: () => apply(f, true) },
          ], { cancelable: true });
          return;
        }
        toast(t("screens:app.whyPlan.yourPlanIsUpdated"));
      },
      onError: () => toast(t("errors:app.whyPlan.couldNotUpdateYourPlan"), "error"),
    });
  if (!plan.data) return <SheetScreen title={t("screens:app.whyPlan.whyThisPlan")}><Text tone="muted">{t("screens:app.whyPlan.yourPlanAppearsHereOnce")}</Text></SheetScreen>;
  const age = ageOn(profile.data?.date_of_birth, Date.now());
  const why = planReasoning(plan.data.programme, {
    split: plan.data.plan.split as Split | null,
    details: plan.data.plan.details as PlanDetails | null,
    age,
    band: engineSetsBand(plan.data.plan.preferences, age),
    chosenMinutes: chosenSessionMinutes(readEngineSetup(plan.data.plan.preferences)?.answers),
  });
  const top = Math.max(why.targetBand[1], ...why.muscles.map((m) => m.sets));
  return (
    <SheetScreen title={t("screens:app.whyPlan.whyThisPlan")} subtitle={why.splitName}>
      <View style={{ gap: space.xs }}>
        <Text variant="bodyStrong">{why.days}</Text>
        {why.lengthNote ? <Text tone="muted">{why.lengthNote}</Text> : null}
        <Text tone="muted">{why.splitWhy}</Text>
      </View>

      {why.muscles.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel right={<Text variant="caption" tone="muted">{t("screens:app.whyPlan.targetTo", { targetBand: why.targetBand[0], targetBand2: why.targetBand[1] })}</Text>}>{t("screens:app.whyPlan.hardSetsAWeek")}</SectionLabel>
          {why.muscles.map((m) => {
            const inBand = m.sets >= why.targetBand[0] && m.sets <= why.targetBand[1];
            return (
              <View key={m.muscle} accessible accessibilityLabel={t("screens:app.whyPlan.setsAWeek", { label: m.label, sets: m.sets })} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <Text variant="caption" style={{ width: 84 }}>{m.label}</Text>
                <View style={{ flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: c.track, overflow: "hidden" }}>
                  <View style={{ width: `${Math.min(100, (m.sets / top) * 100)}%`, height: 8, borderRadius: radius.pill, backgroundColor: inBand ? c.accent : c.textMuted }} />
                </View>
                <Text variant="data" style={{ width: 36, fontSize: 14, textAlign: "right" }}>{m.sets}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {short.data ? (
        <Card style={{ gap: space.sm }}>
          <Text variant="bodyStrong">{t("screens:app.whyPlan.underTheResearchRange")}</Text>
          {short.data.muscles.map((m) => <Text key={m.muscle}>{m.text}</Text>)}
          <Text tone="muted">{short.data.fixText}</Text>
          {short.data.upgrade ? <Text tone="muted">{short.data.upgrade}</Text> : null}
          {short.data.fixes.map((f, i) => (
            <Button key={f.label} label={f.label} variant={i === 0 ? "primary" : "secondary"} loading={fix.isPending && fix.variables?.fix.label === f.label} disabled={fix.isPending} onPress={() => apply(f)} />
          ))}
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:app.whyPlan.howItWorks")}</SectionLabel>
        {why.rules.map((r) => <Text key={r}>{r}</Text>)}
        {why.youth ? <Text variant="bodyStrong">{why.youth}</Text> : null}
        {why.issues.map((i) => <Text key={i} tone="muted">{i}</Text>)}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:app.whyPlan.theResearch")}</SectionLabel>
        {why.evidence.map((e) => (
          <View key={e.url} style={{ gap: 2 }}>
            <Text variant="bodyStrong" tone="accent" accessibilityRole="link" onPress={() => void Linking.openURL(e.url)}>{e.title}</Text>
            <Text variant="caption" tone="muted">{e.text}</Text>
          </View>
        ))}
      </View>
      <Text variant="caption" tone="muted">{why.disclaimer}</Text>
    </SheetScreen>
  );
}
