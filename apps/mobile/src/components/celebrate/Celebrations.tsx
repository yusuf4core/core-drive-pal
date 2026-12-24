// Watches for things worth celebrating and shows them one at a time, where they interrupt nothing.
import { listUserBadges, listXpEvents } from "@4core/api";
import { mayCelebrate, noticeBadges, noticeCores, noticeGame, noticeLeague, quietly, type Celebration, type CorePop as Pop } from "@4core/core/celebrations";
import { localDateKey } from "@4core/core/data";
import { levelTitle } from "@4core/core/game";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useSegments } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Modal, Platform } from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import { useSettings } from "@/data/progress";
import { useGameState } from "@/data/queries";
import { useLastLeague } from "@/data/squad";
import { celebrated, heardQuietly, holding, keepWhatIsTrue, loadCelebrations, notice, setUp, useCelebrations } from "@/lib/celebrations";
import { getFinished, useLiveState } from "@/lib/live-workout";
import { usePlayFairAsk } from "@/lib/play-fair";
import { db } from "@/lib/supabase";
import { CelebrationScreen } from "./CelebrationScreen";
import { CorePop } from "./CorePop";

/** A breath first, so a screen has settled and one never lands on the heels of another. */
const PAUSE_MS = 500;

export function Celebrations({ uid }: { uid: string }) {
  useEffect(() => {
    void loadCelebrations(uid);
  }, [uid]);
  return (
    <>
      <Watch uid={uid} />
      <Show />
    </>
  );
}

function Watch({ uid }: { uid: string }) {
  const store = useCelebrations();
  const { ready, quiet } = store;
  // A log's Undo is on offer or on its way: nothing new is looked for until it has gone (rules in core).
  const held = holding(store);
  const client = useQueryClient();
  const game = useGameState();
  const settings = useSettings().data;
  const last = useLastLeague().data;
  const day = localDateKey();
  const badges = useQuery({ queryKey: [uid, "earned", "badges"], queryFn: async () => (await listUserBadges(db)).flatMap((b) => b.badges?.code ?? []) });
  const xp = useQuery({ queryKey: [uid, "earned", "xp", day], queryFn: async () => (await listXpEvents(db, day, day)).map((e) => ({ key: e.event_key ?? e.id, type: e.type, xp: e.xp })) });

  // Every log that counts changes the game state, so that is when there may be new badges and XP.
  const changed = game.data?.updated_at;
  useEffect(() => {
    if (changed) void client.invalidateQueries({ queryKey: [uid, "earned"] });
  }, [changed, client, uid]);

  const level = game.data?.level;
  const streak = game.data?.streak_days;
  useEffect(() => {
    if (ready && !held && level !== undefined && streak !== undefined) notice((mark) => noticeGame(mark, { level, streak }, levelTitle));
  }, [ready, held, level, streak]);

  useEffect(() => {
    if (!ready || held || !badges.data) return;
    notice((mark) => (quiet.badges ? quietly(noticeBadges(mark, badges.data)) : noticeBadges(mark, badges.data)));
    heardQuietly("badges");
  }, [ready, held, quiet.badges, badges.data]);

  useEffect(() => {
    if (!ready || held || !xp.data) return;
    notice((mark) => {
      const found = noticeCores(mark, day, xp.data);
      if (quiet.pops) return quietly(found);
      // The finish summary closes Performance with a ring of its own.
      return { ...found, pops: getFinished() ? found.pops.filter((p) => p.core !== "performance") : found.pops };
    });
    heardQuietly("pops");
  }, [ready, held, quiet.pops, xp.data, day]);

  // Anything waiting that is no longer true (a log behind it deleted) is taken out before it can show.
  useEffect(() => {
    if (ready && level !== undefined && streak !== undefined) keepWhatIsTrue({ level, streak, ...(badges.data ? { badges: badges.data } : {}), ...(xp.data ? { xpKeys: xp.data.map((e) => e.key) } : {}) });
  }, [ready, level, streak, badges.data, xp.data]);

  const inLeagues = settings ? settings.squad_on && settings.leagues : false;
  useEffect(() => {
    if (ready && inLeagues && last) notice((mark) => noticeLeague(mark, last, Date.now()));
  }, [ready, inLeagues, last]);
  return null;
}

const isPop = (x: Celebration | Pop): x is Pop => "core" in x;

function Show() {
  const { ready, queue, pops, summary } = useCelebrations();
  const { ready: liveReady, live } = useLiveState();
  const route = useSegments()[0] ?? "(tabs)";
  const [shown, setShown] = useState<string | null>(null);
  const all: Array<Celebration | Pop> = [...pops, ...queue];
  // One that is up stays up, whatever joins the queue behind it.
  const next = all.find((x) => x.id === shown) ?? all[0] ?? null;
  const id = next?.id ?? null;
  // The Play fair pledge goes first: nothing lands on top of it.
  const pledge = usePlayFairAsk() !== null;
  const allowed = ready && liveReady && !pledge && mayCelebrate({ route, liveWorkout: live !== null, summary });
  useEffect(() => {
    if (!allowed || !id) {
      setShown(null);
      return;
    }
    const t = setTimeout(() => setShown(id), PAUSE_MS);
    return () => clearTimeout(t);
  }, [allowed, id]);

  const full = next !== null && allowed && shown === next.id && !isPop(next);
  useEffect(() => {
    setUp(full);
  }, [full]);

  if (!next || !allowed || shown !== next.id) return null;
  const done = () => celebrated(next.id);
  if (isPop(next)) return <Over><CorePop key={next.id} pop={next} onDone={done} /></Over>;
  return (
    <Over full onBack={done}>
      <CelebrationScreen
        key={next.id}
        x={next}
        onDone={done}
        onShare={() => {
          done();
          router.push("/share/league");
        }}
      />
    </Over>
  );
}

/** Above everything, the tab bar included. */
function Over({ children, full = false, onBack }: { children: ReactNode; full?: boolean; onBack?: () => void }) {
  if (Platform.OS === "ios") return <FullWindowOverlay unstable_accessibilityContainerViewIsModal={full}>{children}</FullWindowOverlay>;
  return full ? <Modal visible animationType="fade" onRequestClose={onBack}>{children}</Modal> : <>{children}</>;
}
