// Getting started, on Today: the first glass of water, each question skipped in onboarding and the session length.
// Plan items open where they are answered, and answering rebuilds the plan. The X dismisses one item; Close dismisses
// the rest. Dismissed items are kept on the account. The rules are packages/core (getting-started.ts).
import { t } from "@/lib/i18n";
import type { GettingStartedItem } from "@4core/core/getting-started";
import { router } from "expo-router";
import { Droplet, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { logButtonRowInset } from "@4core/core/display";
import { useDisplay } from "@/lib/display";
import { useDismissGettingStarted, useLogFirstWater, type GettingStartedView } from "@/data/getting-started";
import { haptic } from "@/lib/haptics";
import { Button, Card, ChevronRight, space, Text, useColours, useToast } from "@/ui";

const ANSWERED_ON_ITS_OWN_SCREEN = new Set(["goal", "training", "experience", "cardio", "body"]);

function open(item: GettingStartedItem) {
  if (item.id === "username") router.push("/settings/profile");
  else if (ANSWERED_ON_ITS_OWN_SCREEN.has(item.id)) router.push({ pathname: "/plan/answer", params: { step: item.id } });
  else router.push({ pathname: "/plan/fine-tune", params: { item: item.id } });
}

/**
 * `clearLogButton` (the brief layout on Today) keeps every row's end clear of the floating + button, so it never covers
 * the close X. `preview` (the dev preview) makes every control do nothing, so a preview saves nothing.
 */
export function GettingStartedCard({ view, clearLogButton = false, preview = false }: { view: NonNullable<GettingStartedView>; clearLogButton?: boolean; preview?: boolean }) {
  const c = useColours();
  const { logButtonSide } = useDisplay();
  // Screen and card padding already keep the row this far from the edge.
  const inset = clearLogButton ? logButtonRowInset(logButtonSide, space.lg + space.lg) : { left: 0, right: 0 };
  const rowInset = { paddingStart: inset.left, paddingEnd: inset.right };
  const toast = useToast();
  const dismiss = useDismissGettingStarted();
  const logWater = useLogFirstWater();
  const [busy, setBusy] = useState(false);
  const hide = (ids: GettingStartedItem["id"][]) => preview ? undefined : void dismiss(ids).catch(() => toast(t("errors:today.gettingStartedCard.couldNotSaveThatCheck"), "error"));

  const water = async () => {
    if (preview) return;
    setBusy(true);
    try {
      await logWater();
      haptic.success();
      toast(t("screens:today.gettingStartedCard.n10XpYourStreakStarts"));
    } catch {
      toast(t("errors:today.gettingStartedCard.couldNotLogThatCheck"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: space.sm, padding: space.lg }}>
      <View style={[{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.xs }, clearLogButton && { paddingStart: space.xs + inset.left, paddingEnd: space.xs + inset.right }]}>
        <Text variant="heading" style={{ flex: 1 }}>{t("screens:today.gettingStartedCard.gettingStarted")}</Text>
        <Pressable onPress={() => hide(view.items.map((i) => i.id))} accessibilityRole="button" accessibilityLabel={t("screens:today.gettingStartedCard.closeGettingStarted")} hitSlop={10} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
          <X size={20} color={c.textMuted} />
        </Pressable>
      </View>
      <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:today.gettingStartedCard.finishSettingUpWhenYou")}</Text>
      {view.items.map((item) =>
        item.id === "water" ? (
          <View key={item.id} style={{ gap: space.sm, paddingVertical: space.sm, paddingHorizontal: space.xs }}>
            <View style={[{ flexDirection: "row", alignItems: "center", gap: space.md }, rowInset]}>
              <Droplet size={18} color={c.accentText} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{item.label}</Text>
                <Text variant="caption" tone="muted">{item.value}</Text>
              </View>
              <DismissButton label={item.label} onPress={() => hide([item.id])} />
            </View>
            <Button label={t("screens:today.gettingStartedCard.logAGlassOfWater")} variant="secondary" loading={busy} disabled={busy} onPress={() => void water()} />
          </View>
        ) : (
          <View key={item.id} style={[{ flexDirection: "row", alignItems: "center", gap: space.xs }, rowInset]}>
            <Pressable
              onPress={() => (preview ? undefined : open(item))}
              accessibilityRole="button"
              accessibilityLabel={`${item.label}: ${item.value}`}
              style={({ pressed }) => [{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.xs, minHeight: 48 }, pressed && { opacity: 0.6 }]}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accentMark }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{item.label}</Text>
                <Text variant="caption" tone="muted">{item.value}</Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
            <DismissButton label={item.label} onPress={() => hide([item.id])} />
          </View>
        ),
      )}
    </Card>
  );
}

function DismissButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t("screens:today.gettingStartedCard.dismiss", { label })} hitSlop={6} style={{ width: 36, height: 44, alignItems: "center", justifyContent: "center" }}>
      <X size={16} color={c.textMuted} />
    </Pressable>
  );
}
