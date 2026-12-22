import { describe, expect, test } from "vitest";
import { replayGame, socialAwardsFromRows } from "../src/game-replay.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import {
  awardLine, canAccept, headToHead, headToHeadLayout, HEAD_TO_HEAD_STACK_FROM, canChallenge, halfwayAt, holdsPlace, inviteExpiresAt, inviteTimeLeft, ONE_ON_ONE_ACTIVE_MAX, ONE_ON_ONE_METRICS, ONE_ON_ONE_XP,
  oneOnOneAwards, oneOnOneEndsOn, oneOnOneMetricsFor, oneOnOneOutcome, oneOnOneScore, oneOnOneStage, oneOnOneTimeLeft, oneOnOneWinner, pushText,
  resultTitle, scoreText, settlesAt, STEPS_DAY_MAX,
} from "../src/one-on-one.ts";

const at = (iso) => Date.parse(iso);
const day = (cores, workouts = 0, steps = 0) => ({ cores, workouts, steps });
const ALL = ["energy", "performance", "hydration", "recovery"];

describe("1v1 head-to-head at each text size", () => {
  test("side by side up to 1.6x, stacked from there", () => {
    expect(HEAD_TO_HEAD_STACK_FROM).toBe(1.6);
    expect(headToHeadLayout(1).stacked).toBe(false);
    expect(headToHeadLayout(1.59).stacked).toBe(false);
    expect(headToHeadLayout(1.6).stacked).toBe(true);
    expect(headToHeadLayout(3.1).stacked).toBe(true);
  });
  test("the mark's icon grows with its caption, to 2x at most", () => {
    expect(headToHeadLayout(1).icon).toBe(14);
    expect(headToHeadLayout(1.5).icon).toBe(21);
    expect(headToHeadLayout(3.1).icon).toBe(28);
  });
  test("a new text size measures the score again, and back again works the same as the first time", () => {
    expect(headToHeadLayout(3.1).fit).not.toBe(headToHeadLayout(1).fit);
    expect(headToHeadLayout(1)).toEqual(headToHeadLayout(1));
    // Not a number from a broken reading: the default size.
    expect(headToHeadLayout(Number.NaN)).toEqual(headToHeadLayout(1));
    expect(headToHeadLayout(0)).toEqual(headToHeadLayout(1));
  });
});

describe("1v1 metrics", () => {
  test("four metrics, steps only when both have a health app connected", () => {
    expect(ONE_ON_ONE_METRICS.map((m) => m.id)).toEqual(["cores", "workouts", "perfect-days", "steps"]);
    expect(oneOnOneMetricsFor(false).map((m) => m.id)).toEqual(["cores", "workouts", "perfect-days"]);
    expect(oneOnOneMetricsFor(true).map((m) => m.id)).toContain("steps");
  });
});

describe("1v1 scores", () => {
  const days = {
    "2026-12-10": day(ALL, 3, 50_000), // the day before: never counts
    "2026-12-11": day(ALL, 1, 9_000),
    "2026-12-12": day(["energy", "hydration"], 2, 12_000),
    "2026-12-13": day(["hydration", "hydration", "energy"], 0, 250_000),
    "2026-12-17": day(ALL, 1, 8_000.6),
    "2026-12-18": day(ALL, 5, 30_000), // the day after: never counts
  };

  test("only the 7 days from the start count", () => {
    expect(oneOnOneScore("workouts", "2026-12-11", days)).toBe(4);
    expect(oneOnOneScore("perfect-days", "2026-12-11", days)).toBe(2);
  });

  test("cores count up to 4 a day, each core once", () => {
    expect(oneOnOneScore("cores", "2026-12-11", days)).toBe(4 + 2 + 2 + 4);
    expect(oneOnOneScore("cores", "2026-12-11", { "2026-12-11": day([...ALL, ...ALL]) })).toBe(4);
  });

  test("steps add up, a day capped so one bad reading cannot win a week", () => {
    expect(oneOnOneScore("steps", "2026-12-11", days)).toBe(9_000 + 12_000 + STEPS_DAY_MAX + 8_001);
  });

  test("a week of nothing scores 0", () => {
    for (const m of ONE_ON_ONE_METRICS) expect(oneOnOneScore(m.id, "2026-12-11", {})).toBe(0);
  });

  test("score text", () => {
    expect(scoreText("cores", 18)).toBe("18 cores");
    expect(scoreText("workouts", 1)).toBe("1 workout");
    expect(scoreText("perfect-days", 1)).toBe("1 perfect day");
    expect(scoreText("steps", 61234)).toBe("61,234 steps");
  });
});

describe("1v1 results", () => {
  test("the higher score wins, the same score is a draw", () => {
    expect(oneOnOneOutcome(18, 14)).toBe("win");
    expect(oneOnOneOutcome(14, 18)).toBe("loss");
    expect(oneOnOneOutcome(9, 9)).toBe("draw");
    expect(oneOnOneOutcome(0, 0)).toBe("draw");
    expect(oneOnOneWinner({ id: "a", score: 3 }, { id: "b", score: 5 })).toBe("b");
    expect(oneOnOneWinner({ id: "a", score: 5 }, { id: "b", score: 5 })).toBeNull();
  });

  test("both get the finish award, the winner also the win; a loss or a draw never takes away", () => {
    expect(oneOnOneAwards("win", 18)).toEqual({ finish: true, win: true });
    expect(oneOnOneAwards("loss", 14)).toEqual({ finish: true, win: false });
    expect(oneOnOneAwards("draw", 9)).toEqual({ finish: true, win: false });
  });

  test("a side that counted nothing earns nothing, so a 1v1 cannot be farmed for XP", () => {
    expect(oneOnOneAwards("draw", 0)).toEqual({ finish: false, win: false });
    expect(oneOnOneAwards("loss", 0)).toEqual({ finish: false, win: false });
  });

  test("finish is the challenge finish award, a win adds 30 to make one workout", () => {
    expect(ONE_ON_ONE_XP).toEqual({ finish: 20, win: 30 });
    expect(awardLine("win", 18)).toBe("+50 XP for the win");
    expect(awardLine("loss", 14)).toBe("+20 XP for finishing");
    expect(awardLine("draw", 0)).toBe("Count one to earn XP next time.");
  });

  test("result titles never name a score beyond the two counts", () => {
    expect(resultTitle("win", "Sam")).toBe("You won");
    expect(resultTitle("loss", "Sam")).toBe("Sam won");
    expect(resultTitle("draw", "Sam")).toBe("A draw");
  });
});

describe("1v1 timing", () => {
  const sent = at("2026-12-10T09:00:00Z");

  test("an invite expires 48 hours after it is sent", () => {
    expect(inviteExpiresAt(sent)).toBe(at("2026-12-12T09:00:00Z"));
    const row = { status: "invited", createdAt: sent, startsOn: null };
    expect(oneOnOneStage(row, at("2026-12-12T08:59:59Z"), "2026-12-12")).toBe("invited");
    expect(oneOnOneStage(row, at("2026-12-12T09:00:00Z"), "2026-12-12")).toBe("expired");
    expect(inviteTimeLeft(sent, sent)).toBe("Expires in 48 hours");
    expect(inviteTimeLeft(sent, at("2026-12-12T08:00:00Z"))).toBe("Expires in 1 hour");
    expect(inviteTimeLeft(sent, at("2026-12-12T08:30:00Z"))).toBe("Expires in 30 minutes");
    expect(inviteTimeLeft(sent, at("2026-12-12T10:00:00Z"))).toBe("Expired");
  });

  test("it runs 7 days from the day the friend accepts, then waits for late logs", () => {
    expect(oneOnOneEndsOn("2026-12-11")).toBe("2026-12-17");
    const row = { status: "live", createdAt: sent, startsOn: "2026-12-11" };
    expect(oneOnOneStage(row, at("2026-12-17T20:00:00Z"), "2026-12-17")).toBe("live");
    expect(oneOnOneTimeLeft("live", "2026-12-11", "2026-12-11")).toBe("6 days left");
    expect(oneOnOneTimeLeft("live", "2026-12-11", "2026-12-17")).toBe("Ends today");
    expect(oneOnOneStage(row, at("2026-12-18T08:00:00Z"), "2026-12-18")).toBe("finishing");
    expect(oneOnOneTimeLeft("finishing", "2026-12-11", "2026-12-18")).toBe("Result soon");
    // Settled once the last day and 36 hours of grace are over.
    expect(settlesAt("2026-12-11")).toBe(at("2026-12-19T11:59:59Z"));
  });

  test("halfway is three and a half days after accepting", () => {
    expect(halfwayAt(at("2026-12-11T20:00:00Z"))).toBe(at("2026-12-15T08:00:00Z"));
  });

  test("a stored state other than invited or live is kept", () => {
    for (const status of ["settled", "declined", "expired", "cancelled"]) {
      expect(oneOnOneStage({ status, createdAt: sent, startsOn: "2026-12-11" }, at("2026-12-30T00:00:00Z"), "2026-12-30")).toBe(status);
    }
  });
});

describe("1v1 limits", () => {
  const adult = { minor: false, squadOn: true, healthConnected: false, active: 0 };
  const ok = { me: adult, them: adult, friendship: "accepted", blocked: false, pairActive: false, metric: "cores" };

  test("a friend can be challenged", () => {
    expect(canChallenge(ok)).toEqual({ ok: true });
  });

  test("3 at a time, invites sent included; invites received count once accepted", () => {
    expect(holdsPlace("live", false)).toBe(true);
    expect(holdsPlace("finishing", false)).toBe(true);
    expect(holdsPlace("invited", true)).toBe(true);
    expect(holdsPlace("invited", false)).toBe(false);
    expect(holdsPlace("expired", true)).toBe(false);
    expect(holdsPlace("settled", true)).toBe(false);
    expect(canChallenge({ ...ok, me: { ...adult, active: ONE_ON_ONE_ACTIVE_MAX - 1 } }).ok).toBe(true);
    expect(canChallenge({ ...ok, me: { ...adult, active: ONE_ON_ONE_ACTIVE_MAX } })).toEqual({ ok: false, reason: "You have 3 1v1s on. Finish one first." });
    expect(canChallenge({ ...ok, them: { ...adult, active: 3 } })).toEqual({ ok: false, reason: "They have 3 1v1s on already." });
  });

  test("no second 1v1 with the same friend while one is on", () => {
    expect(canChallenge({ ...ok, pairActive: true })).toEqual({ ok: false, reason: "You already have a 1v1 on with them." });
  });

  test("friends only, and never anyone blocked", () => {
    expect(canChallenge({ ...ok, friendship: "pending" })).toEqual({ ok: false, reason: "You can only challenge friends." });
    expect(canChallenge({ ...ok, friendship: "none" }).ok).toBe(false);
    expect(canChallenge({ ...ok, blocked: true })).toEqual({ ok: false, reason: "You can’t challenge this member." });
  });

  test("under 18s: accepted friends only, and only once Squad is on", () => {
    const minor = { ...adult, minor: true };
    expect(canChallenge({ ...ok, me: minor })).toEqual({ ok: true });
    expect(canChallenge({ ...ok, me: minor, friendship: "pending" })).toEqual({ ok: false, reason: "Under 18s can only challenge friends who have accepted." });
    expect(canChallenge({ ...ok, them: minor, friendship: "pending" })).toEqual({ ok: false, reason: "Under 18s can only challenge friends who have accepted." });
    expect(canChallenge({ ...ok, me: { ...minor, squadOn: false } })).toEqual({ ok: false, reason: "Turn Squad on first." });
    expect(canChallenge({ ...ok, them: { ...minor, squadOn: false } })).toEqual({ ok: false, reason: "They need to turn Squad on first." });
  });

  test("steps only when both have a health app connected", () => {
    const health = { ...adult, healthConnected: true };
    expect(canChallenge({ ...ok, metric: "steps", me: health }).ok).toBe(false);
    expect(canChallenge({ ...ok, metric: "steps", them: health }).ok).toBe(false);
    expect(canChallenge({ ...ok, metric: "steps", me: health, them: health })).toEqual({ ok: true });
  });

  test("accepting: only an open invite, and only with a place free", () => {
    const me = { squadOn: true, active: 0 };
    expect(canAccept("invited", me)).toEqual({ ok: true });
    expect(canAccept("expired", me)).toEqual({ ok: false, reason: "This invite has expired." });
    expect(canAccept("cancelled", me).ok).toBe(false);
    expect(canAccept("invited", { ...me, active: 3 })).toEqual({ ok: false, reason: "You have 3 1v1s on. Finish one first." });
    expect(canAccept("invited", { ...me, squadOn: false }).ok).toBe(false);
  });
});

describe("1v1 pushes", () => {
  test("invite, halfway and result, with nothing but the counts", () => {
    expect(pushText("one_on_one_invite", { from: "Sam", metric: "cores" })).toEqual({ title: "Sam challenged you", body: "1v1, cores closed, 7 days. Accept within 48 hours." });
    expect(pushText("one_on_one_halfway", { from: "Sam", metric: "cores", mine: 8, theirs: 10 })).toEqual({ title: "Halfway there", body: "You 8, Sam 10. Time to catch up." });
    expect(pushText("one_on_one_result", { from: "Sam", metric: "cores", outcome: "win", mine: 18, theirs: 14 })).toEqual({ title: "You beat Sam", body: "18 to 14. See the result." });
    expect(pushText("one_on_one_result", { from: "Sam", metric: "cores", outcome: "draw", mine: 9, theirs: 9 }).title).toBe("A draw with Sam");
  });
});

describe("1v1 head-to-head marks and spoken line", () => {
  test("live: the leader is Ahead, said in words", () => {
    expect(headToHead("live", "cores", 3, 2, "Sam")).toEqual({ me: "ahead", them: null, caption: "Ahead", spoken: "You 3 cores, Sam 2 cores. You’re ahead." });
    expect(headToHead("live", "cores", 1, 2, "Sam")).toEqual({ me: null, them: "ahead", caption: "Ahead", spoken: "You 1 core, Sam 2 cores. Sam is ahead." });
    expect(headToHead("finishing", "workouts", 4, 2, "Sam").me).toBe("ahead");
  });

  test("live and level: nobody marked, the scores alone", () => {
    const level = headToHead("live", "workouts", 0, 0, "Sam");
    expect([level.me, level.them]).toEqual([null, null]);
    expect(level.spoken).toBe("You 0 workouts, Sam 0 workouts");
  });

  test("settled: the winner is Won, never Ahead", () => {
    const won = headToHead("settled", "cores", 21, 17, "Sam");
    expect(won).toEqual({ me: "won", them: null, caption: "Won", spoken: "You 21 cores, Sam 17 cores. You won." });
    expect(won.spoken).not.toContain("ahead");
    expect(headToHead("settled", "cores", 10, 17, "Sam")).toEqual({ me: null, them: "won", caption: "Won", spoken: "You 10 cores, Sam 17 cores. Sam won." });
  });

  test("settled draw: nobody marked, said as a draw", () => {
    const draw = headToHead("settled", "cores", 9, 9, "Sam");
    expect([draw.me, draw.them]).toEqual([null, null]);
    expect(draw.spoken).toBe("You 9 cores, Sam 9 cores. A draw.");
  });
});

describe("1v1 XP in the replay", () => {
  const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], workouts: [], nowMs: at("2026-12-28T12:00:00Z") };

  test("the winner gets win and finish, the other finish, each once and never in the league", () => {
    const winner = socialAwardsFromRows({ oneOnOneResults: [{ id: "d1", settled_at: "2026-12-26T10:00:00Z", outcome: "win", score: 18 }] });
    expect(winner.map((a) => [a.id, a.type, a.date])).toEqual([["one-on-one-d1", "challenge_finish", "2026-12-26"], ["one-on-one-win-d1", "challenge_win", "2026-12-26"]]);
    const snap = replayGame({ ...base, awards: winner });
    expect(snap.xp).toBe(50);
    expect(snap.weeklyXp).toBe(0);
    const loser = replayGame({ ...base, awards: socialAwardsFromRows({ oneOnOneResults: [{ id: "d1", settled_at: "2026-12-26T10:00:00Z", outcome: "loss", score: 14 }] }) });
    expect(loser.xp).toBe(20);
    // Kept by the next sync, with the rows gone.
    expect(replayGame({ ...base, settled: snap.ledger, heldBadges: snap.badges }).xp).toBe(50);
  });

  test("a draw: both finish; a side with 0 gets nothing", () => {
    const draw = socialAwardsFromRows({ oneOnOneResults: [{ id: "d2", settled_at: "2026-12-26T10:00:00Z", outcome: "draw", score: 4 }] });
    expect(draw.map((a) => a.type)).toEqual(["challenge_finish"]);
    expect(socialAwardsFromRows({ oneOnOneResults: [{ id: "d3", settled_at: "2026-12-26T10:00:00Z", outcome: "draw", score: 0 }] })).toEqual([]);
  });

  test("losing never takes XP, levels or badges", () => {
    const before = replayGame({ ...base, awards: socialAwardsFromRows({ challengeFinishes: [{ id: "c1", finished_at: "2026-12-20T10:00:00Z" }] }) });
    const after = replayGame({ ...base, settled: before.ledger, heldBadges: before.badges, heldLevel: before.level, awards: socialAwardsFromRows({ oneOnOneResults: [{ id: "d4", settled_at: "2026-12-26T10:00:00Z", outcome: "loss", score: 0 }] }) });
    expect(after.xp).toBe(before.xp);
    expect(after.level).toBe(before.level);
    expect(after.badges).toEqual(before.badges);
  });
});
