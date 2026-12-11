import { blankPlan, copyPlan, recommendedPlan } from "@4core/core/plan-editor";
import { randomUUID } from "expo-crypto";
import { router, Stack } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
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

  const editActive = () => {
    if (!active.data) return;
    const { plan, programme } = active.data;
    // Editing the plan made for you makes a custom copy, so the original stays to switch back to.
    beginDraft({ kind: "plan", programme: plan.source === "generated" ? copyPlan(programme, `custom-${randomUUID()}`, `${programme.name} (custom)`) : programme });
    router.push("/plan/edit");
  };
  const buildNew = () => {
    beginDraft({ kind: "plan", programme: blankPlan(`custom-${randomUUID()}`, "My plan") });
    router.push("/plan/edit");
  };
  const switchTo = (planId: string, name: string) =>
    Alert.alert(`Switch to ${name}?`, "Your workouts and progress stay. Weights and progression carry on from your history.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Switch",
        onPress: () => {
          setSwitching(planId);
          activate.mutate(planId, {
            onSuccess: () => {
              haptic.success();
              toast(`${name} is now your active plan.`);
            },
            onError: () => toast("Could not switch. Check your connection.", "error"),
            onSettled: () => setSwitching(null),
          });
        },
      },
    ]);

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: "Your plans" }} />
      <SectionLabel>Plans</SectionLabel>
      {plans.choices.map((p) => (
        <Card
          key={p.planId}
          onPress={p.active ? undefined : () => switchTo(p.planId, p.name)}
          accessibilityLabel={`${p.name}, ${p.label}, ${p.daysPerWeek} days a week${p.active ? ", active" : ". Switch to this plan"}`}
          style={{ padding: space.lg, borderWidth: p.active ? 2 : 0, borderColor: c.accent }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="subheading">{p.name}</Text>
              <Text variant="caption" tone="muted">{p.label} · {p.daysPerWeek} {p.daysPerWeek === 1 ? "day" : "days"} a week</Text>
            </View>
            {p.active ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: c.accent }}>
                <Check size={14} color={c.onAccent} />
                <Text variant="caption" tone="onAccent">Active</Text>
              </View>
            ) : switching === p.planId ? (
              <Text variant="caption" tone="muted">Switching</Text>
            ) : (
              <Text variant="caption" tone="accent">Switch</Text>
            )}
          </View>
        </Card>
      ))}
      <View style={{ gap: space.sm }}>
        {event ? <Button label="Back to recommended plan" disabled={!recommended} onPress={() => recommended && switchTo(recommended.planId, recommended.name)} /> : null}
        <Button label={event ? "Change your event" : "Train for an event"} variant="secondary" onPress={() => router.push("/plan/event")} />
        {event ? null : <Button label={active.data?.plan.source === "generated" ? "Edit as your own plan" : "Edit this plan"} disabled={!active.data} onPress={editActive} />}
        <Button label="Build a new plan" variant="secondary" onPress={buildNew} />
      </View>
      <Text variant="caption" tone="muted">Your own plans still get suggested weights and progression from your history.</Text>
    </ScrollView>
  );
}
