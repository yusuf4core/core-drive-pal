import { t } from "@/lib/i18n";
import { EVENT_GOAL_INFO, type GoalPlanState } from "@4core/core/goal-plans";
import { PHASE_LABELS, shortDate, weeksText, type PhaseBlock } from "@4core/core/goal-phases";
import { recommendedPlan } from "@4core/core/plan-editor";
import { router } from "expo-router";
import { View } from "react-native";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useActivatePlan, usePlanChoices } from "@/data/library";
import { Button, Card, radius, space, Text, useColours, useToast } from "@/ui";

/** The plan as one bar, a piece for each week: the weeks done in grey, the phase you are in filled, the rest to come. */
export function PhaseBar({ blocks, current }: { blocks: PhaseBlock[]; current: PhaseBlock["phase"] | null }) {
  const c = useColours();
  return (
    <View style={{ gap: space.sm }} accessible accessibilityLabel={t("screens:train.eventPlanCard.leftOf", { map: blocks.map((b) => t("plan:goalPhases.phaseWeeks", { phase: PHASE_LABELS[b.phase], weeksText: weeksText(b.weeks) })).join(". "), weeksText: weeksText(blocks.reduce((n, b) => n + b.left, 0)), reduce: blocks.reduce((n, b) => n + b.weeks, 0) })}>
      <View style={{ flexDirection: "row", gap: space.xs }}>
        {blocks.map((b) => (
          <View key={b.phase} style={{ flex: b.weeks, flexDirection: "row", gap: 2, borderRadius: radius.pill, overflow: "hidden" }}>
            {Array.from({ length: b.weeks }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 8, backgroundColor: i < b.weeks - b.left ? c.textMuted : b.phase === current ? c.accent : c.track }} />
            ))}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.md, rowGap: space.xs }}>
        {blocks.map((b) => (
          <Text key={b.phase} variant="caption" style={{ color: b.phase === current ? c.accentText : c.textMuted }}>{t("plan:goalPhases.phaseWeeksShort", { phase: PHASE_LABELS[b.phase], weeks: b.weeks })}</Text>
        ))}
      </View>
    </View>
  );
}

/** The event plan on Train: what for, where it is now, and the way back to the recommended plan. */
export function EventPlanCard({ state }: { state: GoalPlanState }) {
  const c = useColours();
  const toast = useToast();
  const info = EVENT_GOAL_INFO[state.config.goal];
  const { choices } = usePlanChoices();
  const recommended = recommendedPlan(choices);
  const activate = useActivatePlan();
  const back = () =>
    recommended
      ? activate.mutate(recommended.planId, { onSuccess: () => toast(t("screens:train.eventPlanCard.backOn", { name: recommended.name })), onError: () => toast(t("errors:train.eventPlanCard.couldNotSwitchCheckYour"), "error") })
      : router.push("/plan");
  return (
    <Card style={{ gap: space.md }}>
      <SectionLabel right={<Text variant="caption" tone="muted">{info.eventWord}, {shortDate(state.config.eventDate)}</Text>}>{t("screens:train.eventPlanCard.yourEvent")}</SectionLabel>
      <View style={{ gap: space.xs }}>
        <Text variant="heading">{info.name}</Text>
        <Text variant="bodyStrong" tone="accent">{state.line}</Text>
        <Text tone="muted">{state.finished ? t("screens:train.eventPlanCard.wellDoneRestUpThen") : state.light ? t("screens:train.eventPlanCard.aLighterWeekSoThe") : state.phaseText}</Text>
      </View>
      <PhaseBar blocks={state.blocks} current={state.finished ? null : state.phase} />
      {state.adjustment ? (
        <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.inner, padding: space.md, gap: space.xxs }}>
          <Text variant="bodyStrong">{t("screens:train.eventPlanCard.planAdjusted")}</Text>
          <Text>{state.adjustment}</Text>
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        {state.config.goal === "functional-fitness" ? <Button label={t("screens:train.eventPlanCard.benchmarks")} variant="secondary" onPress={() => router.push("/plan/benchmarks")} /> : null}
        <Button label={state.finished ? t("screens:train.eventPlanCard.pickYourNextEvent") : t("screens:train.eventPlanCard.changeYourEvent")} variant="secondary" onPress={() => router.push("/plan/event")} />
        <Button label={t("screens:train.eventPlanCard.backToRecommendedPlan")} variant={state.finished ? "primary" : "ghost"} loading={activate.isPending} onPress={back} />
      </View>
    </Card>
  );
}
