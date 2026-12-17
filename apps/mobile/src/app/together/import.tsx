// Add from watch or app: link a workout imported from a connected app (a watch through Google Health or Health
// Connect) to the session, so it shows on the summary and counts for the bonus. Strava is never offered: its data earns
// no XP and is never shown to the group. Rules are importChoices in packages/core/src/together.ts.
import { t } from "@/lib/i18n";
import { importChoices, togetherClock, togetherDistance } from "@4core/core/together";
import { router } from "expo-router";
import { Watch } from "lucide-react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useImportedSince, useMyTogether, useTogetherActions, useTogetherMembers } from "@/data/together";
import { useUnits } from "@/lib/prefs";
import { Button, EmptyState, ListGroup, ListRow, useColours, useToast } from "@/ui";

/** How far before the session a workout may have started and still count, as workoutInSession allows. */
const EARLY_MS = 30 * 60_000;

export default function AddFromWatch() {
  const c = useColours();
  const toast = useToast();
  const unit = useUnits().distance;
  const { current } = useMyTogether();
  const members = useTogetherMembers(current?.id ?? null).data ?? [];
  const me = members.find((m) => m.me);
  const imported = useImportedSince(current ? current.createdAt - EARLY_MS : null);
  const { link } = useTogetherActions();
  const choices = current ? importChoices((imported.data ?? []).map((w) => ({ ...w, linked: w.id === me?.workoutId })), current.createdAt, Date.now()) : [];
  const add = (id: string) => {
    if (!current) return;
    link.mutate({ sessionId: current.id, workoutId: id }, {
      onSuccess: () => { toast(t("screens:together.import.addedToTheSession")); router.back(); },
      onError: () => toast(t("errors:together.import.couldnTAddItTry"), "error"),
    });
  };
  return (
    <SheetScreen title={t("screens:together.import.addFromWatchOrApp")} subtitle={t("screens:together.import.workoutsFromYourConnectedApps")}>
      {choices.length ? (
        <ListGroup>
          {choices.map((w) => {
            const sec = w.cardioSec ?? w.durationMin * 60;
            const detail = [w.source, togetherClock(sec), w.distanceM ? togetherDistance(w.distanceM, me?.activity ?? "run", unit) : null].filter(Boolean).join(" · ");
            return <ListRow key={w.id} label={w.title} detail={detail} icon={<Watch size={18} color={c.accentText} />} onPress={() => add(w.id)} accessibilityHint={t("screens:together.import.addsItToTheSession")} />;
          })}
        </ListGroup>
      ) : imported.isPending ? null : (
        <EmptyState icon={<Watch size={40} color={c.accentText} />} title={t("screens:together.import.nothingToAddYet")} body={t("screens:together.import.workoutsFromAConnectedWatch")} />
      )}
      <Button label={t("screens:together.import.connectedApps")} variant="secondary" onPress={() => router.push("/settings/connected")} />
    </SheetScreen>
  );
}
