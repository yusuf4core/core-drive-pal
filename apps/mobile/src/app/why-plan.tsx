import { ageOn } from "@4core/core/game-replay";
import { engineSetsBand, readEngineSetup } from "@4core/core/onboarding-flow";
import { planReasoning, type PlanDetails } from "@4core/core/train";
import type { Split } from "@4core/core/training-plan";
import { Linking, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useActivePlan, useProfile } from "@/data/queries";
import { radius, space, Text, useColours } from "@/ui";

/** Why this plan: the training engine's reasoning, in plain words. */
export default function WhyPlanSheet() {
  const c = useColours();
  const plan = useActivePlan();
  const profile = useProfile();
  if (!plan.data) return <SheetScreen title="Why this plan"><Text tone="muted">Your plan appears here once it is built.</Text></SheetScreen>;
  const age = ageOn(profile.data?.date_of_birth, Date.now());
  const why = planReasoning(plan.data.programme, {
    split: plan.data.plan.split as Split | null,
    details: plan.data.plan.details as PlanDetails | null,
    age,
    band: engineSetsBand(plan.data.plan.preferences, age),
    chosenMinutes: readEngineSetup(plan.data.plan.preferences)?.answers.sessionMinutes ?? null,
  });
  const top = Math.max(why.targetBand[1], ...why.muscles.map((m) => m.sets));
  return (
    <SheetScreen title="Why this plan" subtitle={why.splitName}>
      <View style={{ gap: space.xs }}>
        <Text variant="bodyStrong">{why.days}</Text>
        {why.lengthNote ? <Text tone="muted">{why.lengthNote}</Text> : null}
        <Text tone="muted">{why.splitWhy}</Text>
      </View>

      {why.muscles.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel right={<Text variant="caption" tone="muted">Target {why.targetBand[0]} to {why.targetBand[1]}</Text>}>Hard sets a week</SectionLabel>
          {why.muscles.map((m) => {
            const inBand = m.sets >= why.targetBand[0] && m.sets <= why.targetBand[1];
            return (
              <View key={m.muscle} accessible accessibilityLabel={`${m.label}: ${m.sets} sets a week`} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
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

      <View style={{ gap: space.sm }}>
        <SectionLabel>How it works</SectionLabel>
        {why.rules.map((r) => <Text key={r}>{r}</Text>)}
        {why.youth ? <Text variant="bodyStrong">{why.youth}</Text> : null}
        {why.issues.map((i) => <Text key={i} tone="muted">{i}</Text>)}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel>The research</SectionLabel>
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
