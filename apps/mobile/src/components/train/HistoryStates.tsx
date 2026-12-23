// Train > History's states, drawn from what they are given and nothing else: no data, no cache, no account. Train
// passes the real state (historyFirstRead and historyFooter in core); the development preview (app/dev/history.tsx)
// passes made-up state, so it can show every one without touching the member's data.
import { t } from "@/lib/i18n";
import type { HistoryFooter } from "@4core/core/history-pages";
import { History as HistoryIcon } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useReduceMotion } from "@/lib/motion";
import { SpokenCue, type Cue } from "@/ui/spoken-cue";
import { Button, EmptyState, space, Text, useColours } from "@/ui";

/** No workouts: only once the server said so (showNoWorkouts). */
export function HistoryNoWorkouts({ onViewPlan }: { onViewPlan: () => void }) {
  const c = useColours();
  return <EmptyState icon={<HistoryIcon size={40} color={c.accentText} />} title={t("screens:tabs.train.noWorkoutsYet")} body={t("screens:tabs.train.finishYourFirstSessionAnd")} action={{ label: t("screens:tabs.train.viewPlan"), onPress: onViewPlan }} />;
}

/**
 * The first read failed and nothing is saved: the app’s usual first-load failure, as Chats has it. Said to VoiceOver
 * once as it appears, since it is all there is on the screen.
 */
export function HistoryCouldNotLoad({ onRetry, reason = "offline" }: { onRetry: () => void; reason?: "slow" | "offline" }) {
  const [cue, setCue] = useState<Cue | null>(null);
  // Only the wait ran out: the connection may be fine (historyFirstReadError in core).
  const body = reason === "slow" ? t("train:historyList.takingLonger") : t("train:historyList.checkConnection");
  useEffect(() => {
    setCue({ text: `${t("train:historyList.couldNotLoadFirst")} ${body}`, id: 1 });
  }, [body]);
  return (
    <>
      <SpokenCue cue={cue} />
      <EmptyState title={t("train:historyList.couldNotLoadFirst")} body={body} action={{ label: t("train:historyList.tryAgain"), onPress: onRetry }} />
    </>
  );
}

/**
 * The quiet row under the History list: loading older workouts, a retry if a page failed, or the end once the first
 * workout ever logged is in. `first`: the loading row before there are any rows. Said to VoiceOver as it changes, so
 * landing on a short list does not announce its end.
 */
export function HistoryStatusRow({ state, onRetry, first = false }: { state: HistoryFooter; onRetry: () => void; first?: boolean }) {
  const c = useColours();
  const still = useReduceMotion();
  const loading = first ? t("train:historyList.loadingFirst") : t("train:historyList.loading");
  const words = state === "loading" ? loading : state === "error" ? t("train:historyList.couldNotLoad") : state === "end" ? t("train:historyList.end") : null;
  const [cue, setCue] = useState<Cue | null>(null);
  const last = useRef(state);
  useEffect(() => {
    if (state !== last.current && words) setCue((prev) => ({ text: words, id: (prev?.id ?? 0) + 1 }));
    last.current = state;
  }, [state, words]);
  return (
    <View style={{ minHeight: 44, alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: space.sm }}>
      <SpokenCue cue={cue} />
      {state === "loading" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }} accessible accessibilityLabel={words ?? undefined}>
          {/* The spinner turns; with Reduce Motion the words alone say it is loading. */}
          {still ? null : <ActivityIndicator color={c.textMuted} />}
          <Text variant="caption" tone="muted">{words}</Text>
        </View>
      ) : state === "error" ? (
        <>
          <Text variant="caption" tone="muted" align="center">{words}</Text>
          <Button label={t("train:historyList.tryAgain")} variant="secondary" onPress={onRetry} />
        </>
      ) : state === "end" ? (
        <Text variant="caption" tone="muted" align="center">{words}</Text>
      ) : null}
    </View>
  );
}
