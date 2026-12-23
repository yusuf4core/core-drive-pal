// Development only: Train > History before it has any rows, to check light, dark and large text. Open
// fourcore://dev/history?view=loading (the first read on its way), error (the first read failed, with Try again) or
// empty (the server said there are none). It sets the history caches on this phone and saves nothing to the account:
// Try again or pull to refresh reads the real list again, and Recent reads it again within a minute anyway.
import type { WorkoutHistoryPage } from "@4core/api";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { trainKeys } from "@/data/train";
import { useAuth } from "@/lib/auth";
import { Screen } from "@/ui";

type PreviewView = "loading" | "error" | "empty";

export default function HistoryPreview() {
  const uid = useAuth().session?.user.id ?? null;
  const client = useQueryClient();
  const params = useLocalSearchParams<{ view?: PreviewView }>();
  const view: PreviewView = params.view === "loading" || params.view === "error" ? params.view : "empty";

  useEffect(() => {
    if (!__DEV__ || !uid) return;
    const empty: WorkoutHistoryPage = { workouts: [], next: null, total: 0 };
    // Recent is fresh for a minute, so it does not read the real list back into History straight away.
    client.setQueryData(trainKeys.recent(uid), empty);
    // Made if Train has not read it yet, so the screen finds this and does not read its own.
    client.setQueryData(trainKeys.history(uid), { pages: [empty], pageParams: [null] });
    router.replace({ pathname: "/train", params: { segment: "history" } });
    if (view === "empty") return;
    // Once Train is showing: a list with no rows reads again as it mounts, so that read is stopped and the state set.
    // Not cleared when this screen goes: it goes at once, and the timer is what sets the state.
    setTimeout(async () => {
      const key = trainKeys.history(uid);
      await client.cancelQueries({ queryKey: key, exact: true });
      client.getQueryCache().find({ queryKey: key, exact: true })?.setState(
        view === "error"
          ? { status: "error", data: undefined, error: new Error("preview"), fetchStatus: "idle" }
          : { status: "pending", data: undefined, error: null, fetchStatus: "fetching" },
      );
    }, 800);
  }, [uid, client, view]);

  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>{null}</Screen>;
}
