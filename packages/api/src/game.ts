import { currentUserId, unwrap, type Db, type Tables } from "./client";

export type GameStateRow = Tables<"game_state">;

/** What game-sync returns: the recalculated game state, worked out on the server from the member's logs. */
export type GameSyncResult = {
  nowMs: number;
  xp: number;
  level: number;
  weeklyXp: number;
  weekKey: string;
  activeDays: number;
  streakDays: number;
  bestStreak: number;
  milestoneDays: number;
  streakLastSecuredOn: string | null;
  freezes: number;
  freezeEarnProgress: number;
  leagueTier: GameStateRow["league_tier"];
  badges: string[];
  xpEvents: number;
  gameState: GameStateRow;
};

/** Options for writes that feed the game rules. Pass sync: false to batch several writes and call syncGame once. */
export type GameWriteOptions = { sync?: boolean };

export async function getGameState(db: Db): Promise<GameStateRow> {
  const userId = await currentUserId(db);
  return unwrap(await db.from("game_state").select("*").eq("user_id", userId).single());
}

/**
 * Asks the server to recalculate XP, level, streak, freezes, badges and weekly league XP from the member's logs.
 * Game rows are read-only for members; this is the only way they change.
 */
export async function syncGame(db: Db): Promise<GameSyncResult> {
  const { data, error } = await db.functions.invoke<GameSyncResult>("game-sync", { body: {} });
  if (error || !data) throw new Error(error?.message ?? "Game sync failed.");
  return data;
}

export async function afterGameWrite(db: Db, opts: GameWriteOptions = {}): Promise<void> {
  if (opts.sync !== false) await syncGame(db);
}

export async function listXpEvents(db: Db, from: string, to: string) {
  return unwrap(await db.from("xp_events").select("*").gte("event_on", from).lte("event_on", to).order("occurred_at"));
}

export async function listBadges(db: Db) {
  return unwrap(await db.from("badges").select("*").order("family"));
}

export async function listUserBadges(db: Db) {
  return unwrap(await db.from("user_badges").select("*, badges(*)"));
}

/** The member's badges for the Profile list: code, how many times and when first. Row level security limits it to their own. */
export async function listEarnedBadges(db: Db): Promise<Array<{ code: string; count: number; firstEarnedAt: string | null }>> {
  const rows = unwrap(await db.from("user_badges").select("count, first_earned_at, badges(code)"));
  return rows.flatMap((r) => {
    const code = (r.badges as { code: string } | null)?.code;
    return code ? [{ code, count: r.count, firstEarnedAt: r.first_earned_at }] : [];
  });
}
