// 1v1 challenges: one member against one friend, for 7 days from when the friend accepts. Pure.
//
// Each side's score is counted by game-sync from that member's own logs, the same way as group challenges
// (challenges.ts), and only the count is shared: never food, body or health data. Once the 7 days and the late-log grace
// are over, the database settles the result: the higher score wins, the same score is a draw. Both members get the
// normal challenge finish XP (challenge_finish) and the winner also gets challenge_win, through the replay, under the
// scoring rules of the moment it was settled. Losing never takes anything away.
//
// supabase/migrations/20261231091500_one_on_ones.sql keeps the same limits, and game-sync the same scores.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t, locale, type Translate } from "./i18n.ts";
import { challengeDates, challengeEndsOn, challengeTimeLeft, type ChallengeDay } from "./challenges.ts";
import { XP_RULES } from "./game.ts";

export type OneOnOneMetric = "cores" | "workouts" | "perfect-days" | "steps";

export type OneOnOneMetricInfo = {
  id: OneOnOneMetric;
  title: string;
  /** One line on what counts. */
  how: string;
  /** "cores", "workouts": for "18 cores". */
  unit: string;
  /** Only when both members have a health app connected. */
  needsHealth?: boolean;
};

export const ONE_ON_ONE_METRICS: readonly OneOnOneMetricInfo[] = [
  { id: "cores", get title() { return t("squad:oneOnOne.coresClosed"); }, get how() { return t("squad:oneOnOne.everyCoreYouCloseCounts"); }, unit: "cores" },
  { id: "workouts", get title() { return t("squad:oneOnOne.workoutsFinished"); }, get how() { return t("squad:oneOnOne.everyWorkoutYouFinishCounts"); }, unit: "workouts" },
  { id: "perfect-days", get title() { return t("squad:oneOnOne.perfectDays"); }, get how() { return t("squad:oneOnOne.aDayYouCloseAll"); }, get unit() { return t("squad:oneOnOne.perfectDays2"); } },
  { id: "steps", get title() { return t("squad:oneOnOne.steps"); }, get how() { return t("squad:oneOnOne.everyStepFromYourHealth"); }, unit: "steps", needsHealth: true },
];

export const oneOnOneMetric = (id: string): OneOnOneMetricInfo | null => ONE_ON_ONE_METRICS.find((m) => m.id === id) ?? null;

/** The metrics a pair can pick: steps only when both have a health app connected. */
export const oneOnOneMetricsFor = (bothHealth: boolean) => ONE_ON_ONE_METRICS.filter((m) => !m.needsHealth || bothHealth);

/** Days a 1v1 runs, from the day the friend accepts. */
export const ONE_ON_ONE_DAYS = 7;
/** An invite nobody answers is gone after this. */
export const INVITE_HOURS = 48;
/** 1v1s a member can have on at once, invites they sent included. */
export const ONE_ON_ONE_ACTIVE_MAX = 3;
/** A day's logs can still count the day after a 1v1 ends, for late logs from the last evening. As game-sync. */
export const ONE_ON_ONE_GRACE_HOURS = 36;
/** A day of steps counts up to this, so one bad reading cannot win a week. */
export const STEPS_DAY_MAX = 100_000;

const HOUR = 3_600_000;

/** What the replay knows about a day, plus steps from the member's health app. */
export type OneOnOneDay = ChallengeDay & { steps?: number | null };

/** A member's score over a 1v1's 7 days. Nothing outside them counts. */
export function oneOnOneScore(metric: OneOnOneMetric, startsOn: string, days: Readonly<Record<string, OneOnOneDay>>): number {
  const counted = challengeDates(startsOn).map((d) => days[d] ?? { cores: [], workouts: 0 });
  switch (metric) {
    case "cores": return counted.reduce((sum, d) => sum + Math.min(4, new Set(d.cores).size), 0);
    case "workouts": return counted.reduce((sum, d) => sum + Math.max(0, d.workouts), 0);
    case "perfect-days": return counted.filter((d) => new Set(d.cores).size >= 4).length;
    case "steps": return counted.reduce((sum, d) => sum + Math.min(STEPS_DAY_MAX, Math.max(0, Math.round(d.steps ?? 0))), 0);
  }
}

export type OneOnOneOutcome = "win" | "loss" | "draw";

/** How it ended for the member: the higher score wins, the same score is a draw. */
export function oneOnOneOutcome(mine: number, theirs: number): OneOnOneOutcome {
  return mine === theirs ? "draw" : mine > theirs ? "win" : "loss";
}

/** The winner's id, or null for a draw. */
export function oneOnOneWinner(a: { id: string; score: number }, b: { id: string; score: number }): string | null {
  return a.score === b.score ? null : a.score > b.score ? a.id : b.id;
}

/**
 * The XP a settled 1v1 earns the member. Both get the normal finish award and the winner also gets the win award, as long
 * as they counted something: a week of nothing earns nothing, so a 1v1 cannot be started just for the XP. A loss or a
 * draw only ever adds, never takes away.
 */
export function oneOnOneAwards(outcome: OneOnOneOutcome, mine: number): { finish: boolean; win: boolean } {
  const counted = mine > 0;
  return { finish: counted, win: counted && outcome === "win" };
}

/** What the awards are worth today, for the screens. The replay scores each by the rules of its moment. */
export const ONE_ON_ONE_XP = { finish: XP_RULES.challenge_finish.xp, win: XP_RULES.challenge_win.xp } as const;

/** When an invite sent at this moment stops being open. */
export const inviteExpiresAt = (sentAt: number) => sentAt + INVITE_HOURS * HOUR;

/** The 7 days, from the UK date the friend accepted. */
export const oneOnOneEndsOn = (startsOn: string) => challengeEndsOn(startsOn);

/** Halfway through the 7 days, for the push. */
export const halfwayAt = (acceptedAt: number) => acceptedAt + (ONE_ON_ONE_DAYS / 2) * 24 * HOUR;

/** When the result can be settled: the end of the last day, plus the grace for late logs. */
export const settlesAt = (startsOn: string) => Date.parse(`${oneOnOneEndsOn(startsOn)}T23:59:59Z`) + ONE_ON_ONE_GRACE_HOURS * HOUR;

/** Stored states. "settled" has a result; the rest never will. */
export type OneOnOneStatus = "invited" | "live" | "settled" | "declined" | "expired" | "cancelled";
/** What a member sees. "finishing" is a 1v1 past its 7 days, waiting for late logs before the result. */
export type OneOnOneStage = "invited" | "live" | "finishing" | "settled" | "declined" | "expired" | "cancelled";

export type OneOnOneRow = { status: OneOnOneStatus; createdAt: number; startsOn: string | null };

/** Where a 1v1 is now. An unanswered invite past 48 hours is expired, whatever the row still says. */
export function oneOnOneStage(row: OneOnOneRow, now: number, today: string): OneOnOneStage {
  if (row.status === "invited") return now >= inviteExpiresAt(row.createdAt) ? "expired" : "invited";
  if (row.status === "live" && row.startsOn && today > oneOnOneEndsOn(row.startsOn)) return "finishing";
  return row.status;
}

/**
 * Whether a 1v1 takes one of the member's 3 places: one on, or an invite they sent that is still open. An invite they
 * were sent takes a place only once they accept it.
 */
export const holdsPlace = (stage: OneOnOneStage, sentByMe: boolean) => stage === "live" || stage === "finishing" || (stage === "invited" && sentByMe);

/** "6 days left", "Ends today", "Result soon", for the live card. */
export function oneOnOneTimeLeft(stage: OneOnOneStage, startsOn: string | null, today: string): string {
  if (stage === "finishing") return t("squad:oneOnOne.resultSoon");
  if (stage !== "live" || !startsOn) return "";
  return challengeTimeLeft(startsOn, today);
}

/** "Expires in 47 hours", "Expires in 30 minutes", for an invite. */
export function inviteTimeLeft(sentAt: number, now: number): string {
  const ms = inviteExpiresAt(sentAt) - now;
  if (ms <= 0) return "Expired";
  const hours = Math.floor(ms / HOUR);
  if (hours >= 1) return t("squad:oneOnOne.expiresInHour", { count: hours });
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return t("squad:oneOnOne.expiresInMinute", { count: minutes });
}

/** "18 cores", "1 workout", "12,480 steps". */
export function scoreText(metric: OneOnOneMetric, score: number): string {
  const info = oneOnOneMetric(metric)!;
  const n = score.toLocaleString(locale());
  const unit = score === 1 ? info.unit.replace(/s$/, "") : info.unit;
  return `${n} ${unit}`;
}

/** The result line on the card: "You won", "Sam won", "A draw". */
export function resultTitle(outcome: OneOnOneOutcome, theirName: string): string {
  return outcome === "draw" ? t("squad:oneOnOne.aDraw") : outcome === "win" ? t("squad:oneOnOne.youWon") : t("squad:oneOnOne.won", { theirName });
}

/** From this text size the two head-to-head tiles stack, one above the other. */
export const HEAD_TO_HEAD_STACK_FROM = 1.6;

/**
 * How the head-to-head tiles sit at the phone's text size, worked out again on every change: side by side (each tile
 * an equal share of the row) or stacked (each as tall as its words), and the mark's icon, which grows with its caption
 * up to 2x. `fit` changes with the text size, so a tile that fits its score to its width measures again.
 */
export function headToHeadLayout(fontScale: number): { stacked: boolean; icon: number; fit: string } {
  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  return { stacked: scale >= HEAD_TO_HEAD_STACK_FROM, icon: Math.round(14 * Math.min(scale, 2)), fit: `fit-${scale}` };
}

/** How one side of the head-to-head is marked: "ahead" while it runs, "won" once settled, or nothing. */
export type HeadToHeadMark = "ahead" | "won" | null;

/**
 * What the head-to-head shows and says at each stage. While it runs (live or finishing) the leader is marked "Ahead";
 * once settled the winner is marked "Won", never "Ahead"; level scores and a draw mark nobody. `spoken` is the one line a
 * screen reader reads for both tiles.
 */
export function headToHead(stage: OneOnOneStage, metric: OneOnOneMetric, mine: number, theirs: number, theirName: string): {
  me: HeadToHeadMark; them: HeadToHeadMark; caption: string; spoken: string;
} {
  const settled = stage === "settled";
  const mark: HeadToHeadMark = settled ? "won" : "ahead";
  const me = mine > theirs ? mark : null;
  const them = theirs > mine ? mark : null;
  const slots = { scoreText: scoreText(metric, mine), firstName: theirName, scoreText2: scoreText(metric, theirs) };
  const key = settled
    ? (me ? "youWon" : them ? "themWon" : "drawn")
    : (me ? "youAhead" : them ? "themAhead" : null);
  const spoken = key ? t(`screens:squadCoachAccess.${key}`, slots) : t("screens:squad.oneOnOneCard.you2", slots);
  return { me, them, caption: settled ? t("screens:squadCoachAccess.won") : t("screens:squadCoachAccess.ahead"), spoken };
}

/** What the member earned, in one line: "+40 XP: win and finish", "+20 XP for finishing", or what to do next time. */
export function awardLine(outcome: OneOnOneOutcome, mine: number, xp = ONE_ON_ONE_XP): string {
  const a = oneOnOneAwards(outcome, mine);
  if (a.win) return t("squad:oneOnOne.xpForTheWin", { value: xp.win + xp.finish });
  if (a.finish) return t("squad:oneOnOne.xpForFinishing", { finish: xp.finish });
  return t("squad:oneOnOne.countOneToEarnXp");
}

export type Person = {
  /** 18 and over, or under. */
  minor: boolean;
  squadOn: boolean;
  suspended?: boolean;
  healthConnected: boolean;
  /** 1v1s that take one of this member's places now (holdsPlace). */
  active: number;
};

export type ChallengeCheck = { ok: true } | { ok: false; reason: string };

/**
 * Whether a member can challenge this person to this metric now. The database asks the same questions
 * (public.start_one_on_one); this is for the screens, so a button is never offered that would be refused.
 */
export function canChallenge(x: {
  me: Person;
  them: Person;
  friendship: "accepted" | "pending" | "none";
  blocked: boolean;
  /** A 1v1 between the pair is on, or an invite between them is open. */
  pairActive: boolean;
  metric: OneOnOneMetric;
}): ChallengeCheck {
  const { me, them } = x;
  if (x.blocked) return { ok: false, reason: t("squad:oneOnOne.youCanTChallengeThis") };
  if (!me.squadOn) return { ok: false, reason: t("squad:oneOnOne.turnSquadOnFirst") };
  if (me.suspended) return { ok: false, reason: t("squad:oneOnOne.yourSquadAccountIsPaused") };
  if (!them.squadOn) return { ok: false, reason: me.minor || them.minor ? t("squad:oneOnOne.theyNeedToTurnSquad") : t("squad:oneOnOne.theyDonTHaveSquad") };
  // Under 18s: accepted friends only. Everyone else: friends too, so nobody is challenged by a stranger.
  if (x.friendship !== "accepted") return { ok: false, reason: me.minor || them.minor ? t("squad:oneOnOne.under18sCanOnlyChallenge") : t("squad:oneOnOne.youCanOnlyChallengeFriends") };
  if (x.pairActive) return { ok: false, reason: t("squad:oneOnOne.youAlreadyHaveA1v1") };
  if (me.active >= ONE_ON_ONE_ACTIVE_MAX) return { ok: false, reason: t("squad:oneOnOne.youHave1v1sOnFinish", { ONE_ON_ONE_ACTIVE_MAX }) };
  if (them.active >= ONE_ON_ONE_ACTIVE_MAX) return { ok: false, reason: t("squad:oneOnOne.theyHave1v1sOnAlready", { ONE_ON_ONE_ACTIVE_MAX }) };
  const info = oneOnOneMetric(x.metric);
  if (!info) return { ok: false, reason: t("squad:oneOnOne.thatChallengeIsnTAvailable") };
  if (info.needsHealth && !(me.healthConnected && them.healthConnected)) return { ok: false, reason: t("squad:oneOnOne.stepsNeedsAHealthApp") };
  return { ok: true };
}

/** Whether the invited member can accept now. */
export function canAccept(stage: OneOnOneStage, me: Pick<Person, "squadOn" | "suspended" | "active">): ChallengeCheck {
  if (stage === "expired") return { ok: false, reason: t("squad:oneOnOne.thisInviteHasExpired") };
  if (stage !== "invited") return { ok: false, reason: t("squad:oneOnOne.thisInviteIsnTOpen") };
  if (!me.squadOn) return { ok: false, reason: t("squad:oneOnOne.turnSquadOnFirst") };
  if (me.suspended) return { ok: false, reason: t("squad:oneOnOne.yourSquadAccountIsPaused") };
  if (me.active >= ONE_ON_ONE_ACTIVE_MAX) return { ok: false, reason: t("squad:oneOnOne.youHave1v1sOnFinish", { ONE_ON_ONE_ACTIVE_MAX }) };
  return { ok: true };
}

/** The pushes a 1v1 queues, once each. Sent once push notifications are live. */
export type OneOnOnePush = "one_on_one_invite" | "one_on_one_halfway" | "one_on_one_result";

const METRIC_TITLE: Record<OneOnOneMetric, string> = { cores: "coresClosed", workouts: "workoutsFinished", "perfect-days": "perfectDays", steps: "steps" };

/** The words of each push, for the member it goes to, in the language `tr` gives (the receiver's, from push-text.ts).
 * No scores beyond the two counts, no food, body or health data. */
export function pushText(kind: OneOnOnePush, x: { from: string; metric: OneOnOneMetric; outcome?: OneOnOneOutcome; mine?: number; theirs?: number }, tr: Translate = t): { title: string; body: string } {
  const title = tr(`squad:oneOnOne.${METRIC_TITLE[x.metric] ?? "coresClosed"}`);
  if (kind === "one_on_one_invite") return { title: tr("squad:oneOnOne.challengedYou", { from: x.from }), body: tr("squad:oneOnOne.n1v17DaysAcceptWithin", { title: title.toLowerCase() }) };
  if (kind === "one_on_one_halfway") return { title: tr("squad:oneOnOne.halfwayThere"), body: ((x.mine ?? 0) >= (x.theirs ?? 0) ? tr("squad:oneOnOne.youKeepItUp", { value: x.mine ?? 0, from: x.from, value2: x.theirs ?? 0 }) : tr("squad:oneOnOne.youTimeToCatch", { value: x.mine ?? 0, from: x.from, value2: x.theirs ?? 0 })) };
  const outcome = x.outcome ?? "draw";
  return { title: outcome === "draw" ? tr("squad:oneOnOne.aDrawWith", { from: x.from }) : outcome === "win" ? tr("squad:oneOnOne.youBeat", { from: x.from }) : tr("squad:oneOnOne.wonThisOne", { from: x.from }), body: tr("squad:oneOnOne.toSeeTheResult", { value: x.mine ?? 0, value2: x.theirs ?? 0 }) };
}
