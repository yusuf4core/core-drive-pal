// Getting started, on Today: the first glass of water, each question skipped in onboarding and the session length.
// Plan items open where they are answered, and answering rebuilds the plan. The X dismisses one item; Close dismisses
// the rest. Dismissed items are kept on the account. The rules are packages/core (getting-started.ts); the drawing is
// GettingStartedList.tsx.
import { t } from "@/lib/i18n";
import { FIRST_GLASS_ML, firstGlassToast, type GettingStartedItem } from "@4core/core/getting-started";
import { useFormat } from "@/lib/units";
import { router } from "expo-router";
import { useState } from "react";
import { GettingStartedList } from "@/components/today/GettingStartedList";
import { logButtonClearance } from "@/components/today/TodayBriefView";
import { useDismissGettingStarted, useLogFirstWater, type GettingStartedView } from "@/data/getting-started";
import { waterNotAdded } from "@/data/fuel";
import { useDisplay } from "@/lib/display";
import { haptic } from "@/lib/haptics";
import { space, useToast } from "@/ui";

const ANSWERED_ON_ITS_OWN_SCREEN = new Set(["goal", "training", "experience", "cardio", "body"]);

function open(item: GettingStartedItem) {
  if (item.id === "username") router.push("/settings/profile");
  // How much you run is asked on Favourite cardio.
  else if (item.id === "running") router.push({ pathname: "/plan/answer", params: { step: "cardio" } });
  else if (ANSWERED_ON_ITS_OWN_SCREEN.has(item.id)) router.push({ pathname: "/plan/answer", params: { step: item.id } });
  else router.push({ pathname: "/plan/fine-tune", params: { item: item.id } });
}

/** `clearLogButton` (the brief layout on Today) keeps every row's end clear of the floating + button, so it never covers the close X. */
export function GettingStartedCard({ view, clearLogButton = false }: { view: NonNullable<GettingStartedView>; clearLogButton?: boolean }) {
  const { logButtonSide } = useDisplay();
  const toast = useToast();
  const dismiss = useDismissGettingStarted();
  const logWater = useLogFirstWater();
  const fmt = useFormat();
  const [busy, setBusy] = useState(false);
  const hide = (ids: GettingStartedItem["id"][]) => void dismiss(ids).catch(() => toast(t("errors:today.gettingStartedCard.couldNotSaveThatCheck"), "error"));

  const water = async () => {
    setBusy(true);
    try {
      await logWater();
      haptic.success();
      toast(firstGlassToast(fmt.water(FIRST_GLASS_ML)));
    } catch {
      toast(waterNotAdded(), "error");
    } finally {
      setBusy(false);
    }
  };

  // Screen and card padding already keep the row this far from the edge. Start and end, so right to left is right too.
  const clearance = clearLogButton ? logButtonClearance(logButtonSide, space.lg + space.lg) : null;
  return <GettingStartedList items={view.items} clearance={clearance} waterBusy={busy} onClose={hide} onWater={() => void water()} onOpen={open} />;
}
