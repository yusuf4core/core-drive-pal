// The end of Today's header with either proposal on: the bell (FEATURES.notificationsInbox) and the level as words
// (FEATURES.headerLevel), then the streak and the avatar as on every tab (main's HeaderActions, unchanged). With both
// flags off, Today uses TabStack's own header and none of this is drawn. The coach stays at the start, as on every
// tab. The development preview draws the same pieces from HeaderDrawing.tsx with made-up values.
import { router } from "expo-router";
import { HeaderActions } from "@/components/TabStack";
import { useInboxLive, useInboxNew } from "@/data/inbox";
import { useGameState } from "@/data/queries";
import { InboxBellButton, LevelView } from "./HeaderDrawing";

const openInbox = () => router.push("/inbox");
const openLevels = () => router.push({ pathname: "/how/[topic]", params: { topic: "xp" } });

function WithBell({ showLevel }: { showLevel: boolean }) {
  useInboxLive();
  const hasNew = useInboxNew();
  const game = useGameState().data;
  return (
    <HeaderActions>
      <InboxBellButton hasNew={hasNew} onPress={openInbox} />
      {showLevel ? <LevelView level={game?.level} onPress={openLevels} /> : null}
    </HeaderActions>
  );
}

function LevelOnly() {
  const game = useGameState().data;
  return (
    <HeaderActions>
      <LevelView level={game?.level} onPress={openLevels} />
    </HeaderActions>
  );
}

/** Today's header end for the flags that are on. Only drawn when at least one is. */
export function TodayHeaderEnd({ bell, level }: { bell: boolean; level: boolean }) {
  return bell ? <WithBell showLevel={level} /> : level ? <LevelOnly /> : null;
}
