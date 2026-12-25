import { t } from "@/lib/i18n";
import { blankPlan, copyPlan, recommendedPlan } from "@4core/core/plan-editor";
import { randomUUID } from "expo-crypto";
import { router, Stack } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useRebuildPlan } from "@/data/goal-plan";
import { useActivatePlan, usePlanChoices } from "@/data/library";
import { useActivePlan } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { beginDraft } from "@/lib/plan-draft";
import { Button, Card, radius, space, Text, useColours, useToast } from "@/ui";

/** Your plans: switch between the plan made for you and your own, edit one, or build a new one. */
export default function PlansScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const active = useActivePlan();
  const plans = usePlanChoices();
  const activate = useActivatePlan();
  const event = Boolean(active.data?.plan.goal_type);
  const recommended = recommendedPlan(plans.choices);
  const [switching, setSwitching] = useState<string | null>(null);
  const rebuild = useRebuildPlan();

  const rebuildFromAnswers = (replaceOwn = false) =>
    rebuild.mutate(replaceOwn, {
      onSuccess: (r) => {
        if (r.kind === "ask") {
          Alert.alert(t("screens:plan.index.replaceYourOwnPlan"), t("screens:plan.index.aNewPlanIsMade"), [
            { text: t("screens:plan.index.keepMyPlan"), style: "cancel" },
            { text: t("screens:plan.index.replace"), onPress: () => rebuildFromAnswers(true) },
          ], { cancelable: true });
          return;
        }
        haptic.success();
        toast(t("screens:plan.index.yourPlanIsRebuiltFrom"));
      },
      onError: () => toast(t("errors:plan.index.couldNotRebuildYourPlan"), "error"),
    });

  const editActive = () => {
    if (!active.data) return;
    const { plan, programme } = active.data;
    // Editing the plan made for you makes a custom copy, so the original stays to switch back to.
    beginDraft({ kind: "plan", programme: plan.source === "generated" ? copyPlan(programme, `custom-${randomUUID()}`, t("screens:plan.index.custom", { name: programme.name })) : programme });
    router.push("/plan/edit");
  };
  const buildNew = () => {
    beginDraft({ kind: "plan", programme: blankPlan(`custom-${randomUUID()}`, t("screens:plan.index.myPlan")) });
    router.push("/plan/edit");
  };
  const switchTo = (planId: string, name: string) =>
    Alert.alert(t("screens:plan.index.switchTo", { name }), t("screens:plan.index.yourWorkoutsAndProgressStay"), [
      { text: t("screens:plan.index.cancel"), style: "cancel" },
      {
        text: t("screens:plan.index.switch"),
        onPress: () => {
          setSwitching(planId);
          activate.mutate(planId, {
            onSuccess: () => {
              haptic.success();
              toast(t("screens:plan.index.isNowYourActivePlan", { name }));
            },
            onError: () => toast(t("errors:plan.index.couldNotSwitchCheckYour"), "error"),
            onSettled: () => setSwitching(null),
          });
        },
      },
    ], { cancelable: true });

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: t("screens:plan.index.yourPlans") }} />
      <SectionLabel>{t("screens:plan.index.plans")}</SectionLabel>
      {plans.choices.map((p) => (
        <Card
          key={p.planId}
          onPress={p.active ? undefined : () => switchTo(p.planId, p.name)}
          accessibilityLabel={(p.active ? t("screens:plan.index.daysAWeekActive", { name: p.name, label: p.label, daysPerWeek: p.daysPerWeek }) : t("screens:plan.index.daysAWeekSwitchToThis", { name: p.name, label: p.label, daysPerWeek: p.daysPerWeek }))}
          style={{ padding: space.lg, borderWidth: p.active ? 2 : 0, borderColor: c.accentMark }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="subheading">{p.name}</Text>
              <Text variant="caption" tone="muted">{t("screens:plan.index.daysAWeek", { label: p.label, count: p.daysPerWeek })}</Text>
            </View>
            {p.active ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: c.accent }}>
                <Check size={14} color={c.onAccent} />
                <Text variant="caption" tone="onAccent">{t("screens:plan.index.active")}</Text>
              </View>
            ) : switching === p.planId ? (
              <Text variant="caption" tone="muted">{t("screens:plan.index.switching")}</Text>
            ) : (
              <Text variant="caption" tone="accent">{t("screens:plan.index.switch")}</Text>
            )}
          </View>
        </Card>
      ))}
      {/* One primary action: the plan made for you. Editing, events and a blank plan are secondary. */}
      <View style={{ gap: space.sm }}>
        {event ? (
          <Button label={t("screens:plan.index.backToRecommendedPlan")} disabled={!recommended} onPress={() => recommended && switchTo(recommended.planId, recommended.name)} />
        ) : (
          <Button label={rebuild.isPending ? t("screens:plan.index.remakingYourPlan") : t("screens:plan.index.remakeFromMyAnswers")} disabled={rebuild.isPending} onPress={() => rebuildFromAnswers()} />
        )}
        {event ? null : <Text variant="caption" tone="muted">{t("screens:plan.index.aFreshPlanMadeFor")}</Text>}
      </View>
      <View style={{ gap: space.sm }}>
        <Button label={event ? t("screens:plan.index.changeYourEvent") : t("screens:plan.index.trainForAnEvent")} variant="secondary" onPress={() => router.push("/plan/event")} />
        {event ? null : <Button label={active.data?.plan.source === "generated" ? t("screens:plan.index.editAsYourOwnPlan") : t("screens:plan.index.editThisPlan")} variant="secondary" disabled={!active.data} onPress={editActive} />}
        <Button label={t("screens:plan.index.startABlankPlan")} variant="ghost" onPress={buildNew} />
        <Text variant="caption" tone="muted">{t("screens:plan.index.aBlankPlanIsYours")}</Text>
      </View>
      <Text variant="caption" tone="muted">{t("screens:plan.index.yourOwnPlansStillGet")}</Text>
    </ScrollView>
  );
}
