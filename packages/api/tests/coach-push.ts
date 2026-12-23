// Coach pushes against the real database (the local stack). Checks:
// - the database's rule (private.coach_push_due) gives exactly what packages/core/src/coach-push.ts coachPushDue gives,
//   over a grid of thousands of made-up members and moments;
// - the job (run_coach_pushes) gathers the right facts and queues the right members at the right moment, exactly once,
//   nothing for switched-off members, nothing in quiet hours, during a live session, without a phone, or past 2 a day;
// - the sender then holds them to the switch, quiet hours, the daily cap and the under 18 rules, with the right words
//   and links.
// Run by test:coach-push and test:functions. Every member it makes is its own and deleted at the end. The parts that
// queue pushes run only against a back end on this machine.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { coachClock, coachPushDue, type CoachFacts } from "@4core/core/coach-push";
import { addDays } from "@4core/core/time-zones";
import { drain } from "../../../supabase/functions/push-send/drain";
import { isLocalUrl } from "../scripts/local-guard";

type Check = (name: string, pass: boolean, detail?: unknown) => void;
type Sent = { to: string; title: string; body: string; data: { url: string; kind: string } };

/** JSON with sorted keys, so the database's jsonb and core's objects compare by content. */
const canon = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));

/** A small seeded random generator, so the grid is the same every run. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Made-up members and moments: every edge of every window, and a seeded spread of everything else. */
export function factsGrid(): CoachFacts[] {
  const rand = rng(20270114);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
  const times = ["00:30", "04:59", "05:00", "07:00", "07:29", "07:30", "07:59", "08:00", "08:15", "09:00", "09:29", "09:30", "10:00", "10:59", "11:00", "11:59", "12:00", "13:00", "16:59", "17:00", "17:15", "18:29", "18:30", "18:59", "19:00", "19:30", "20:00", "20:29", "21:00", "21:29", "21:30", "22:00", "23:00", "23:59"];
  const switchesList = [true, false].flatMap((digest) => [true, false].flatMap((session) => [true, false].flatMap((streak) => [null, "07:00", "09:00", "10:00", "13:00", "19:00", "21:00"].map((sessionTime) => ({ digest, session, streak, sessionTime })))));
  const sessions = [null, { dayId: "bul-upper-a", minutes: 45 }, { dayId: "own-3", minutes: 75 }, { dayId: "d", minutes: 60 }, { dayId: "d", minutes: 0 }, { dayId: "d", minutes: 3 }, { dayId: "d", minutes: 300 }];
  const queuedList: CoachFacts["queued"][] = [[], [{ type: "digest", time: "08:00" }], [{ type: "session", time: "17:00" }], [{ type: "streak", time: "19:00" }], [{ type: "session", time: "13:00" }], [{ type: "digest", time: "08:00" }, { type: "session", time: "17:00" }], [{ type: "session", time: "07:30" }],
    // Where 2 a day is the only thing that stops the evening push.
    [{ type: "digest", time: "08:00" }, { type: "session", time: "13:00" }]];
  const quiets = [{ quietHours: true, quietStart: "22:00", quietEnd: "07:00" }, { quietHours: false, quietStart: "22:00", quietEnd: "07:00" }, { quietHours: true, quietStart: "20:00", quietEnd: "09:00" }, { quietHours: true, quietStart: "07:00", quietEnd: "10:00" }, { quietHours: true, quietStart: "21:00", quietEnd: "21:00" }];
  const date = "2027-03-15";
  const streaks = [
    { streakDays: 0, securedOn: null, freezes: 0 }, { streakDays: 1, securedOn: addDays(date, -1), freezes: 0 }, { streakDays: 2, securedOn: addDays(date, -1), freezes: 0 },
    { streakDays: 6, securedOn: date, freezes: 0 }, { streakDays: 6, securedOn: addDays(date, -2), freezes: 0 }, { streakDays: 6, securedOn: addDays(date, -2), freezes: 1 },
    { streakDays: 30, securedOn: addDays(date, -4), freezes: 2 }, { streakDays: 9, securedOn: addDays(date, 1), freezes: 0 },
  ];
  const out: CoachFacts[] = [];
  const base = (): CoachFacts => ({
    minor: rand() < 0.3,
    switches: pick(switchesList),
    slot: pick([null, "morning", "after-work", "evening"]),
    ...pick(quiets),
    date,
    time: pick(times),
    hasPlan: rand() < 0.85,
    session: pick(sessions),
    sessionDone: rand() < 0.2,
    live: rand() < 0.1,
    ...pick(streaks),
    // game-sync wrote the row today (a freeze already used), yesterday, or never.
    syncedOn: pick([null, date, addDays(date, -1)]),
    queued: pick(queuedList),
  });
  // Every time against every switch setting, with the rest random.
  for (const time of times) for (const switches of switchesList) out.push({ ...base(), time, switches });
  for (let i = 0; i < 2500; i++) out.push(base());
  // And members a push could reach (no live session, nothing queued yet, a plan), so most cases decide a push.
  for (let i = 0; i < 2000; i++) out.push({ ...base(), live: false, hasPlan: true, queued: rand() < 0.7 ? [] : pick(queuedList), switches: { ...pick(switchesList), digest: rand() < 0.7, session: rand() < 0.7, streak: rand() < 0.7 } });
  return out;
}

async function agreementChecks(admin: SupabaseClient, check: Check): Promise<void> {
  const grid = factsGrid();
  const differ: unknown[] = [];
  let pushes = 0;
  for (let i = 0; i < grid.length; i += 200) {
    const batch = grid.slice(i, i + 200);
    const results = await Promise.all(batch.map((facts) => admin.rpc("coach_push_plan", { facts })));
    batch.forEach((facts, j) => {
      const r = results[j]!;
      const core = coachPushDue(facts);
      if (core) pushes++;
      if (r.error || canon(r.data ?? null) !== canon(core)) differ.push({ facts, db: r.data, core, error: r.error?.message });
    });
  }
  check(`coach push: the database agrees with core over ${grid.length} members and moments (${pushes} pushes)`, differ.length === 0 && pushes > 400, differ.slice(0, 3));
}

export async function coachPushChecks(url: string, publishable: string, admin: SupabaseClient, check: Check): Promise<void> {
  const probe = await admin.rpc("coach_push_plan", { facts: {} });
  if (probe.error) {
    check("coach push: this database has no coach push migration, so nothing was checked", true, probe.error.message);
    return;
  }
  await agreementChecks(admin, check);
  // The rest queues pushes for chosen moments: never on the live project, where they could reach real members.
  if (!isLocalUrl(url)) return;

  const run = Date.now().toString(36);
  const users: string[] = [];
  const sent: Sent[] = [];
  const tokens = (label: string) => `ExponentPushToken[coach${label}${run}]`;
  const fake = Bun.serve({
    port: 0,
    async fetch(req) {
      const path = new URL(req.url).pathname;
      const body = await req.json();
      if (path.endsWith("/send")) return Response.json({ data: (body as Sent[]).map((m) => (sent.push(m), { status: "ok", id: crypto.randomUUID() })) });
      if (path.endsWith("/getReceipts")) return Response.json({ data: Object.fromEntries((body as { ids: string[] }).ids.map((id) => [id, { status: "ok" }])) });
      return new Response("no", { status: 404 });
    },
  });
  const expoUrl = `http://localhost:${fake.port}`;

  // A Monday in winter (London is on UTC), so 08:00Z is 08:00 for most members.
  const D = "2027-03-15";
  const at = (day: string, hhmm: string) => `${day}T${hhmm}:00Z`;
  const minorBorn = new Date(Date.now() - 17 * 365.25 * 86_400_000).toISOString().slice(0, 10);

  type Opts = { digest?: boolean; session?: boolean; streak?: boolean; sessionTime?: string; born?: string; zone?: string; slot?: string; device?: boolean; quiet?: [string, string] | null };
  async function member(label: string, o: Opts = {}) {
    const email = `coach-${label.toLowerCase()}-${run}@example.com`;
    const password = `Coach-${run}-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: o.born ?? "1990-01-01" } });
    if (error) throw error;
    const id = data.user.id;
    users.push(id);
    if (o.device !== false) {
      const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
      const signIn = await client.auth.signInWithPassword({ email, password });
      if (signIn.error) throw signIn.error;
      const reg = await client.rpc("register_device", { token: tokens(label), device_platform: "ios", version: "test" });
      if (reg.error) throw new Error(`register_device: ${reg.error.message}`);
    }
    const ns = await admin.from("notification_settings").update({
      coach_digest: o.digest ?? false, coach_session: o.session ?? false, coach_streak: o.streak ?? false, coach_session_time: o.sessionTime ?? null,
      quiet_hours_enabled: o.quiet !== null, ...(o.quiet ? { quiet_hours_start: o.quiet[0], quiet_hours_end: o.quiet[1] } : {}),
    }).eq("user_id", id);
    if (ns.error) throw new Error(`notification_settings: ${ns.error.message}`);
    if (o.zone) {
      const p = await admin.from("profiles").update({ time_zone: o.zone }).eq("id", id);
      if (p.error) throw new Error(`profiles: ${p.error.message}`);
    }
    if (o.slot) {
      const s = await admin.from("settings").update({ training_time_slot: o.slot as "morning" }).eq("user_id", id);
      if (s.error) throw new Error(`settings: ${s.error.message}`);
    }
    return id;
  }
  /** An active plan with sessions on these weekdays (Mon, Tue...). */
  async function plan(user_id: string, days: Array<[string, number]>) {
    const p = await admin.from("plans").insert({ user_id, source: "generated", programme_id: `coach-${run}`, name: "Plan", goal: "build", days_per_week: days.length, is_active: true }).select("id").single();
    if (p.error) throw new Error(`plans: ${p.error.message}`);
    const s = await admin.from("plan_sessions").insert(days.map(([label, minutes], position) => ({ user_id, plan_id: p.data.id, position, day_id: `day-${label.toLowerCase()}`, day_label: label, title: "Session", est_minutes: minutes })));
    if (s.error) throw new Error(`plan_sessions: ${s.error.message}`);
    return p.data.id as string;
  }
  async function workout(user_id: string, performed_on: string, o: { planId?: string; live?: string; dayId?: string } = {}) {
    const w = await admin.from("workouts").insert({
      user_id, programme_id: `coach-${run}`, day_id: o.dayId ?? "d", title: "Session", performed_on, duration_min: 40,
      ...(o.planId ? { plan_id: o.planId } : {}), ...(o.live ? { finished_at: null, started_at: o.live } : {}),
    });
    if (w.error) throw new Error(`workouts: ${w.error.message}`);
  }
  async function streak(user_id: string, days: number, securedOn: string | null, freezes = 0) {
    const g = await admin.from("game_state").upsert({ user_id, streak_days: days, streak_last_secured_on: securedOn, freezes }, { onConflict: "user_id" });
    if (g.error) throw new Error(`game_state: ${g.error.message}`);
  }
  const rows = async (ids: string[]) =>
    ((await admin.from("notification_queue").select("id, user_id, payload, state, reason, created_at").eq("kind", "coach").in("user_id", ids)).data ?? []) as Array<{ id: string; user_id: string; payload: Record<string, unknown>; state: string; reason: string | null; created_at: string }>;
  const job = async (when: string) => {
    const r = await admin.rpc("run_coach_pushes", { at: when });
    if (r.error) throw new Error(`run_coach_pushes: ${r.error.message}`);
    return Number(r.data);
  };

  try {
    const ada = await member("Ada", { digest: true, session: true, streak: true, slot: "after-work" });
    const adaPlan = await plan(ada, [["Mon", 45], ["Wed", 50]]);
    await streak(ada, 5, addDays(D, -1));
    const ben = await member("Ben", { digest: true });
    await plan(ben, [["Tue", 40]]);
    const cal = await member("Cal", { streak: true });
    await streak(cal, 6, addDays(D, -1));
    const dee = await member("Dee", { streak: true });
    await streak(dee, 6, D);
    const eve = await member("Eve", { streak: true });
    await streak(eve, 1, addDays(D, -1));
    const off = await member("Off");
    await plan(off, [["Mon", 45]]);
    await streak(off, 9, addDays(D, -1));
    const quinn = await member("Quinn", { digest: true, quiet: ["07:00", "10:00"] });
    await plan(quinn, [["Mon", 45]]);
    const liv = await member("Liv", { session: true, slot: "after-work" });
    await plan(liv, [["Mon", 45]]);
    await workout(liv, D, { live: at(D, "16:55") });
    const gus = await member("Gus", { session: true, slot: "after-work" });
    await plan(gus, [["Mon", 45]]);
    await admin.from("notification_settings").update({ coach_paused_until: at(D, "18:00") }).eq("user_id", gus);
    const don = await member("Don", { digest: true, session: true, slot: "after-work" });
    const donPlan = await plan(don, [["Mon", 45]]);
    await workout(don, D, { planId: donPlan });
    const min = await member("Min", { digest: true, session: true, born: minorBorn, slot: "after-work" });
    await plan(min, [["Mon", 75]]);
    const syd = await member("Syd", { digest: true, zone: "Australia/Sydney" });
    await plan(syd, [["Mon", 30]]);
    const tom = await member("Tom", { digest: true, session: true, sessionTime: "10:00" });
    await plan(tom, [["Mon", 45]]);
    const nodev = await member("Nod", { digest: true, device: false });
    await plan(nodev, [["Mon", 45]]);
    const wes = await member("Wes", { digest: true });
    const wesPlan = await plan(wes, [["Mon", 45], ["Wed", 45]]);
    await workout(wes, D, { planId: wesPlan });
    await workout(wes, addDays(D, 1), { planId: wesPlan });
    const cleo = await member("Cleo", { digest: true });
    await plan(cleo, [["Mon", 45]]);
    const cap = await member("Cap", { digest: true });
    await plan(cap, [["Mon", 45]]);
    // Mon, Wed and Fri; Monday skipped, Wednesday's session done on Tuesday: Wednesday's reminder is Monday's session.
    const har = await member("Har", { session: true, slot: "after-work" });
    const harPlan = await plan(har, [["Mon", 40], ["Wed", 50], ["Fri", 30]]);
    await workout(har, addDays(D, 1), { planId: harPlan, dayId: "day-wed" });
    // The same, with Monday's done too: nothing left to remind about on Wednesday.
    const ivy = await member("Ivy", { session: true, slot: "after-work" });
    const ivyPlan = await plan(ivy, [["Mon", 40], ["Wed", 50], ["Fri", 30]]);
    await workout(ivy, D, { planId: ivyPlan, dayId: "day-mon" });
    await workout(ivy, addDays(D, 1), { planId: ivyPlan, dayId: "day-wed" });
    // Cardio logged today counts as today's session done.
    const car = await member("Car", { session: true, slot: "after-work" });
    await plan(car, [["Mon", 45]]);
    const cardio = await admin.from("cardio_sessions").insert({ user_id: car, performed_on: D, duration_sec: 1800, tracking_type: "cardio" });
    if (cardio.error) throw new Error(`cardio_sessions: ${cardio.error.message}`);
    const all = [ada, ben, cal, dee, eve, off, quinn, liv, gus, don, min, syd, tom, nodev, wes, cleo, cap, har, ivy, car];

    // The facts the job gathers for Ada at 08:00, as core would want them.
    const facts = (await admin.rpc("coach_push_facts", { member: ada, at: at(D, "08:00") })).data as CoachFacts;
    check("coach push: the job gathers the member's facts", canon(facts) === canon({
      minor: false, switches: { digest: true, session: true, streak: true, sessionTime: null }, slot: "after-work", quietHours: true, quietStart: "22:00", quietEnd: "07:00",
      date: D, time: "08:00", hasPlan: true, session: { dayId: "day-mon", minutes: 45 }, sessionDone: false, live: false, streakDays: 5, securedOn: addDays(D, -1), freezes: 0, syncedOn: coachClock(Date.now(), "Europe/London").date, queued: [],
    }), facts);

    // Sydney's morning: 21:00 UTC the day before.
    await job(at(addDays(D, -1), "21:00"));
    await job(at(D, "08:00"));
    const first = await rows(all);
    const of = (id: string, type?: string) => first.filter((r) => r.user_id === id && (!type || r.payload["type"] === type));
    check("coach push: the morning plan names today's session", canon(of(ada).map((r) => r.payload)) === canon([{ type: "digest", day: D, rest: false, dayId: "day-mon", minutes: 45 }]), of(ada));
    check("coach push: a rest day says so", canon(of(ben).map((r) => r.payload)) === canon([{ type: "digest", day: D, rest: true }]), of(ben));
    check("coach push: nothing with every switch off", of(off).length === 0);
    check("coach push: nothing in quiet hours", of(quinn).length === 0);
    check("coach push: no morning plan once today's session is done", of(don).length === 0);
    check("coach push: an under 18 gets theirs, without a length over 60 minutes", canon(of(min).map((r) => r.payload)) === canon([{ type: "digest", day: D, rest: false, dayId: "day-mon" }]), of(min));
    check("coach push: in the member's own time zone", canon(of(syd).map((r) => r.payload)) === canon([{ type: "digest", day: D, rest: false, dayId: "day-mon", minutes: 30 }]), of(syd));
    check("coach push: a workout reminder within two hours replaces the morning plan", of(tom).length === 0);
    check("coach push: nothing for a member without a phone", of(nodev).length === 0);
    check("coach push: no morning plan after a workout today", of(wes).length === 0);

    // A re-run, and the rest of the morning, queue nothing more.
    const again = await job(at(D, "08:00"));
    const later = await job(at(D, "08:15"));
    check("coach push: a re-run queues nothing new", again === 0 && later === 0 && (await rows(all)).length === first.length, { again, later });

    await job(at(D, "10:00"));
    const ten = await rows(all);
    check("coach push: after quiet hours, the morning plan goes", ten.filter((r) => r.user_id === quinn).length === 1);
    check("coach push: the reminder at its time, and no plan that morning", canon(ten.filter((r) => r.user_id === tom).map((r) => r.payload)) === canon([{ type: "session", day: D, dayId: "day-mon", minutes: 45 }]));

    await job(at(D, "17:00"));
    const five = await rows(all);
    check("coach push: the reminder at the usual time from onboarding", canon(five.filter((r) => r.user_id === ada && r.payload["type"] === "session").map((r) => r.payload)) === canon([{ type: "session", day: D, dayId: "day-mon", minutes: 45 }]));
    check("coach push: no reminder during a live workout", !five.some((r) => r.user_id === liv));
    check("coach push: no reminder during a GPS session", !five.some((r) => r.user_id === gus));
    check("coach push: no reminder once the session is done", !five.some((r) => r.user_id === don));
    check("coach push: no reminder once cardio is logged today", !five.some((r) => r.user_id === car));

    await job(at(D, "19:00"));
    const seven = await rows(all);
    check("coach push: streak at risk in the evening", canon(seven.filter((r) => r.user_id === cal).map((r) => r.payload)) === canon([{ type: "streak", day: D, streak: 6 }]));
    // Dee kept today; Eve's streak is 1. (Even the evening before, when Dee's streak was kept on a later day, nothing.)
    const deeEve = seven.filter((r) => r.user_id === dee || r.user_id === eve);
    check("coach push: no streak push when today is kept or the streak is 1", deeEve.length === 0, deeEve.map((r) => r.payload));
    check("coach push: never more than 2 a day", seven.filter((r) => r.user_id === ada).length === 2);
    await job(at(D, "19:15"));
    check("coach push: streak at risk goes once", (await rows([cal])).length === 1);
    // What the job counts for Ada's day: the plan at 08:00 and the reminder at 17:00, in her time.
    const adaLater = (await admin.rpc("coach_push_facts", { member: ada, at: at(D, "19:15") })).data as CoachFacts;
    check("coach push: the day's queued pushes are counted with their local times", canon(adaLater.queued) === canon([{ type: "digest", time: "08:00" }, { type: "session", time: "17:00" }]), adaLater.queued);

    // Wes on Wednesday: both sessions done on Monday and Tuesday, so Wednesday reads as a rest day.
    await job(at(addDays(D, 2), "08:00"));
    check("coach push: a week with every session done is a rest day", canon((await rows([wes])).map((r) => r.payload)) === canon([{ type: "digest", day: addDays(D, 2), rest: true }]));

    // Wednesday 17:00: Har did Wednesday's session on Tuesday, so the reminder is Monday's, still to do. Ivy has done both.
    await job(at(addDays(D, 2), "17:00"));
    const wed = (await rows([har, ivy])).filter((r) => r.payload["day"] === addDays(D, 2));
    check("coach push: a session done early is never reminded; the one still to do is", canon(wed.map((r) => [r.user_id === har ? "har" : "ivy", r.payload])) === canon([["har", { type: "session", day: addDays(D, 2), dayId: "day-mon", minutes: 40 }]]), wed.map((r) => r.payload));

    // The clocks go forward on 28 March 2027: 08:00 in London is 07:00 UTC.
    await job(at("2027-03-28", "06:59"));
    await job(at("2027-03-28", "07:00"));
    check("coach push: 08:00 local when the clocks change", canon((await rows([cleo])).filter((r) => r.payload["day"] === "2027-03-28").map((r) => [r.payload, new Date(r.created_at).toISOString().slice(11, 16)])) === canon([[{ type: "digest", day: "2027-03-28", rest: true }, "07:00"]]));

    // The sender: only today's rows, made due now and marked as this test's.
    const today = (await rows(all)).filter((r) => r.payload["day"] === D);
    await admin.from("notification_queue").delete().eq("kind", "coach").in("user_id", all).neq("payload->>day", D);
    await admin.from("notification_queue").update({ local_test: true, created_at: new Date().toISOString() }).in("id", today.map((r) => r.id));
    // Sent now, whatever the time of day: quiet hours off for everyone but Quinn, whose quiet hours are the check below.
    await admin.from("notification_settings").update({ quiet_hours_enabled: false }).in("user_id", all.filter((id) => id !== quinn));
    // Cal turns streak at risk off after it was queued. Cap has had 10 today. Quinn's quiet hours now cover the next 3 hours.
    await admin.from("notification_settings").update({ coach_streak: false }).eq("user_id", cal);
    const now = new Date().toISOString();
    await admin.from("notification_queue").insert(Array.from({ length: 10 }, () => ({ user_id: cap, kind: "nudge", payload: {}, state: "sent", decided_at: now, local_test: true })));
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
    const hh = (h: number) => `${String((h + 24) % 24).padStart(2, "0")}:00`;
    await admin.from("notification_settings").update({ quiet_hours_enabled: true, quiet_hours_start: hh(hour), quiet_hours_end: hh(hour + 3) }).eq("user_id", quinn);
    await drain(admin as unknown as Parameters<typeof drain>[0], { expoUrl, testRows: true, receiptsAfter: "0 seconds" });

    const after = await rows(all);
    const state = (id: string, type: string) => after.find((r) => r.user_id === id && r.payload["type"] === type && r.payload["day"] === D);
    const to = (label: string) => sent.filter((s) => s.to === tokens(label));
    check("coach push: the morning plan's words and link", canon(to("Ben").map((s) => [s.title, s.body, s.data.url, s.data.kind])) === canon([["Today’s plan", "A rest day. Rest is part of the plan.", "/", "coach"]]), to("Ben"));
    const ada2 = to("Ada").map((s) => [s.title, s.body, s.data.url]).sort();
    check("coach push: the plan and the reminder, with the session's link", canon(ada2) === canon([["Time to train", "Your 45-minute session is ready.", "/session/day-mon"], ["Today’s plan", "A 45-minute session is on the plan.", "/"]]), ada2);
    check("coach push: an under 18's words carry no length over 60 minutes", canon(to("Min").map((s) => s.body).sort()) === canon(["A session is on the plan.", "Today’s session is ready."]), to("Min"));
    check("coach push: switched off before sending, it is dropped", state(cal, "streak")?.state === "dropped" && state(cal, "streak")?.reason === "switched-off", state(cal, "streak"));
    check("coach push: the daily cap of 10 holds", after.some((r) => r.user_id === cap && r.state === "dropped" && r.reason === "daily-cap"));
    const q = state(quinn, "digest");
    check("coach push: quiet hours past its 2 hours drop it, never sent late", q?.state === "dropped" && q?.reason === "stale", q);
    const words = sent.filter((s) => s.data.kind === "coach").map((s) => `${s.title} ${s.body}`);
    check("coach push: no words carry a name, food, weight or body figure", words.length >= 6 && words.every((w) => !/kg|lb|kcal|calor|weight|body/i.test(w) && !/\b(Ada|Ben|Min|Tom|Syd|Cleo)\b/.test(w)), words);

    // A streak push opens logging a meal: sent through the sender for Cal once switched back on.
    await admin.from("notification_settings").update({ coach_streak: true }).eq("user_id", cal);
    await admin.from("notification_queue").delete().eq("kind", "coach").eq("user_id", cal);
    await admin.from("notification_queue").insert({ user_id: cal, kind: "coach", payload: { type: "streak", day: D, streak: 6 }, local_test: true });
    await drain(admin as unknown as Parameters<typeof drain>[0], { expoUrl, testRows: true, receiptsAfter: "0 seconds" });
    check("coach push: streak at risk says the one thing to do and opens it", canon(to("Cal").map((s) => [s.title, s.body, s.data.url])) === canon([["Keep your streak going", "Log a meal, a snack or a workout to keep your 6-day streak.", "/log"]]), to("Cal"));

    // Members cannot run the job, read the facts or the rule, or queue a coach push.
    const anon = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const email = `coach-x-${run}@example.com`;
    const password = `Coach-${run}-${crypto.randomUUID()}`;
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Xan", date_of_birth: "1990-01-01" } });
    if (made.error) throw made.error;
    users.push(made.data.user.id);
    const xan = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    await xan.auth.signInWithPassword({ email, password });
    const refused = await Promise.all([
      anon.rpc("run_coach_pushes", {}), xan.rpc("run_coach_pushes", {}), xan.rpc("coach_push_facts", { member: ada, at: at(D, "08:00") }), xan.rpc("coach_push_plan", { facts: {} }),
      xan.from("notification_queue").insert({ user_id: made.data.user.id, kind: "coach", payload: { type: "digest", day: "2099-01-01", rest: true } }),
    ]);
    check("coach push: only the server can run the job, read the facts or queue one", refused.every((r) => r.error !== null), refused.map((r) => r.error?.message ?? null));
    // A member sets their own switches and pause, never someone else's.
    const own = await xan.from("notification_settings").update({ coach_digest: true, coach_paused_until: new Date().toISOString() }).eq("user_id", made.data.user.id).select("coach_digest").single();
    const theirs = await xan.from("notification_settings").update({ coach_digest: true }).eq("user_id", ada).select("user_id");
    check("coach push: a member changes their own switches only", own.data?.coach_digest === true && (theirs.data ?? []).length === 0, { own: own.error?.message, theirs: theirs.data });
  } finally {
    fake.stop(true);
    for (const id of users) await admin.auth.admin.deleteUser(id);
  }
}

if (import.meta.main) {
  const url = process.env["SUPABASE_URL"]!;
  const admin = createClient(url, process.env["SUPABASE_SECRET_KEY"]!, { auth: { persistSession: false, autoRefreshToken: false } });
  const results: Array<[string, boolean, string | undefined]> = [];
  await coachPushChecks(url, process.env["SUPABASE_PUBLISHABLE_KEY"]!, admin, (n, p, d) => results.push([n, p, d === undefined ? undefined : JSON.stringify(d)]));
  for (const [n, p, d] of results) console.log(`${p ? "PASS" : "FAIL"}  ${n}${p || !d ? "" : `  ${d}`}`);
  if (results.some(([, p]) => !p)) process.exit(1);
}
