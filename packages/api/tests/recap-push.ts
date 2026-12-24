// Recap and Wrapped pushes against the real database (the local stack): who the hourly job queues for, that it queues
// once per period, and that the sender then holds them to quiet hours, the daily cap, the switch and the under 18
// rules. Also checks the database's periods and days agree with packages/core/src/recap-push.ts. Run by test:push and
// test:functions, after pushSendChecks. Every member it makes is its own and deleted at the end.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { recapPushDays, recapPushesDue, savedWeekSetting } from "@4core/core/recap-push";
import { accountColumns, DEFAULT_NOTIFICATIONS, notificationSettingsToSave, prefsToNotificationSettings } from "@4core/core/preferences";
import { addDays, mondayOf } from "@4core/core/goal-phases";
import { ukDate } from "@4core/core/time-zones";
import { drain } from "../../../supabase/functions/push-send/drain";
import { isLocalUrl } from "../scripts/local-guard";

type Check = (name: string, pass: boolean, detail?: unknown) => void;
type Sent = { to: string; title: string; body: string; data: { url: string; kind: string } };

/** The database and core agree on the periods due and the days each looks at, over two months of hours and settings. */
async function agreementChecks(admin: SupabaseClient, check: Check): Promise<void> {
  const settings: Array<Record<string, unknown> | null> = [
    null, { weight: "kg" }, { weekStart: "monday" }, { weekStart: "sunday" },
    { weekStart: "monday", weekStartSince: "2027-02-28" }, { weekStart: "sunday", weekStartSince: "2027-03-02" }, { weekStart: "sunday", weekStartSince: "2027-03-07" },
  ];
  // Every 5 hours from 27 Feb to 6 Apr 2027: Mondays, a 1st on a Monday (1 Mar), 1 Apr, the clocks going forward (28 Mar).
  const moments: number[] = [];
  for (let t = Date.parse("2027-02-27T00:00:00Z"); t < Date.parse("2027-04-06T00:00:00Z"); t += 5 * 3_600_000) moments.push(t);
  // And the edges of 09:00 UK, in winter and summer time.
  moments.push(Date.parse("2027-03-08T08:59:00Z"), Date.parse("2027-03-08T09:00:00Z"), Date.parse("2027-04-05T07:59:00Z"), Date.parse("2027-04-05T08:00:00Z"), Date.parse("2027-04-01T08:30:00Z"));
  const differ: unknown[] = [];
  for (const units of settings) {
    const results = await Promise.all(moments.map((t) => admin.rpc("recap_push_plan", { at: new Date(t).toISOString(), units })));
    moments.forEach((t, i) => {
      const db = ((results[i]!.data ?? []) as Array<{ type: string; period: string; from_day: string; to_day: string }>).map((r) => ({ type: r.type, period: r.period, from: r.from_day, to: r.to_day }));
      const core = recapPushesDue(t).map((p) => ({ ...p, ...recapPushDays(p, savedWeekSetting(units)) }));
      if (results[i]!.error || JSON.stringify(db) !== JSON.stringify(core)) differ.push({ at: new Date(t).toISOString(), units, db, core, error: results[i]!.error?.message });
    });
  }
  check(`recap push: the database agrees with core on periods and days (${moments.length * settings.length} cases)`, differ.length === 0, differ.slice(0, 3));
}

/**
 * The app's save of the switches, against whichever schema this database has. Without the recaps column (main before
 * this migration) the guarded save still saves every other switch, and the old all-in-one update is refused; with it,
 * recaps saves too once the row has shown the column. Returns whether the column is there.
 */
async function switchSaveChecks(url: string, publishable: string, admin: SupabaseClient, check: Check): Promise<boolean> {
  const run = Date.now().toString(36);
  const email = `recap-save-${run}@example.com`;
  const password = `Recap-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Sav", date_of_birth: "1990-01-01" } });
  if (error) throw error;
  try {
    const me = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const signIn = await me.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    const read = await me.from("notification_settings").select("*").eq("user_id", data.user.id).single();
    const columns = accountColumns(read.data as Record<string, unknown> | null);
    const has = columns.includes("recaps");
    const label = has ? "with the recaps column" : "without the recaps column (main's schema)";
    // The member turns News and offers off and Recap and Wrapped on, before the phone knows the account's columns.
    const n = { ...DEFAULT_NOTIFICATIONS, newsOffers: false, squadMessages: false, recaps: true };
    const first = await me.from("notification_settings").update(notificationSettingsToSave(n, null)).eq("user_id", data.user.id).select("*").single();
    check(`switch save ${label}: every other switch saves before the columns are known`, first.error === null && first.data?.offers === false && first.data?.squad_messages === false, first.error?.message);
    const seen = accountColumns(first.data as Record<string, unknown> | null);
    const second = await me.from("notification_settings").update(notificationSettingsToSave(n, seen)).eq("user_id", data.user.id).select("*").single();
    const stored = (second.data as Record<string, unknown> | null)?.["recaps"];
    check(`switch save ${label}: once the row is seen, the save still works and recaps is ${has ? "saved" : "left out"}`, second.error === null && (has ? stored === true : stored === undefined), second.error?.message ?? stored);
    if (!has) {
      const all = await me.from("notification_settings").update(prefsToNotificationSettings(n)).eq("user_id", data.user.id);
      check("switch save without the recaps column: the old all-in-one update would have been refused", all.error !== null, all.error?.code);
    }
    return has;
  } finally {
    await admin.auth.admin.deleteUser(data.user.id);
  }
}

export async function recapPushChecks(url: string, publishable: string, admin: SupabaseClient, check: Check): Promise<void> {
  const migrated = await switchSaveChecks(url, publishable, admin, check);
  if (!migrated) {
    check("recap push: this database has no recap migration, so only the switch save was checked", true);
    return;
  }
  await agreementChecks(admin, check);
  // The rest queues pushes for chosen moments, past and future: never on the live project, where they would reach
  // real members with the switch on. Live runs check only the agreement above, which reads nothing.
  if (!isLocalUrl(url)) return;

  const run = Date.now().toString(36);
  const users: string[] = [];
  const sent: Sent[] = [];
  const tokens = (label: string) => `ExponentPushToken[recap${label}${run}]`;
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

  async function member(label: string, born = "1990-01-01", opts: { recaps?: boolean; units?: Record<string, unknown> } = {}) {
    const email = `recap-${label.toLowerCase()}-${run}@example.com`;
    const password = `Recap-${run}-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: born } });
    if (error) throw error;
    const id = data.user.id;
    users.push(id);
    const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    const reg = await client.rpc("register_device", { token: tokens(label), device_platform: "ios", version: "test" });
    if (reg.error) throw new Error(`register_device: ${reg.error.message}`);
    const ns = await admin.from("notification_settings").update({ recaps: opts.recaps ?? true, quiet_hours_enabled: false }).eq("user_id", id);
    if (ns.error) throw new Error(`notification_settings: ${ns.error.message}`);
    if (opts.units) {
      const s = await admin.from("settings").update({ units: opts.units }).eq("user_id", id);
      if (s.error) throw new Error(`settings: ${s.error.message}`);
    }
    return id;
  }
  const workout = async (user_id: string, performed_on: string, strava = false) => {
    const id = crypto.randomUUID();
    const w = await admin.from("workouts").insert({ id, user_id, programme_id: strava ? "free" : "p", day_id: strava ? "import" : "d", title: strava ? "Morning run" : "Upper A", performed_on, duration_min: 30, ...(strava ? { imported_from: "Strava" } : {}) });
    if (w.error) throw new Error(`workouts: ${w.error.message}`);
    if (strava) {
      const c = await admin.from("cardio_sessions").insert({ user_id, workout_id: id, performed_on, tracking_type: "cardio", activity: "run", duration_sec: 1800, distance_km: 6, source: "Strava" });
      if (c.error) throw new Error(`cardio_sessions: ${c.error.message}`);
    }
  };
  const recapRows = async (ids: string[]) =>
    ((await admin.from("notification_queue").select("id, user_id, payload, state, reason, send_after").eq("kind", "recap").in("user_id", ids)).data ?? []) as Array<{ id: string; user_id: string; payload: { type: string; period: string }; state: string; reason: string | null; send_after: string | null }>;

  try {
    // Monday of this UK week, at 10:00 UTC (10:00 or 11:00 in London). Every day the job looks at is in the past.
    const monday = mondayOf(ukDate(Date.now()));
    const at = `${monday}T10:00:00Z`;
    const lastSunday = addDays(monday, -1); // in a Monday week only
    const sundayBefore = addDays(monday, -8); // in a Sunday week only
    const midweek = addDays(monday, -5);
    const minorBorn = new Date(Date.now() - 17 * 365.25 * 86_400_000).toISOString().slice(0, 10);

    const ada = await member("Ada");
    const nia = await member("Nia");
    const sol = await member("Sol");
    const off = await member("Off", "1990-01-01", { recaps: false });
    const minOn = await member("Min", minorBorn);
    const minOff = await member("Mo", minorBorn, { recaps: false });
    const quinn = await member("Quinn");
    const cap = await member("Cap");
    const sunny = await member("Sunny", "1990-01-01", { units: { weight: "kg", weekStart: "sunday" } });
    const monty = await member("Monty", "1990-01-01", { units: { weight: "kg", weekStart: "monday" } });
    const nora = await member("Nora");
    const xavi = await member("Xavi");
    const rowOnly = await member("Rowan");
    const cardioOnly = await member("Carla");
    const unfinished = await member("Una");
    const all = [ada, nia, sol, off, minOn, minOff, quinn, cap, sunny, monty, nora, xavi, rowOnly, cardioOnly, unfinished];

    for (const id of [ada, off, minOn, minOff, quinn, cap]) await workout(id, midweek);
    await workout(sol, midweek, true);
    await workout(sol, addDays(midweek, 1), true);
    await workout(sunny, sundayBefore);
    await workout(monty, sundayBefore);
    // No saved week start: the last Sunday is in only one of the two weeks, so it never earns a push on its own.
    await workout(nora, lastSunday);
    // Strava marked only on the workout, only on its cardio session, and a workout never finished: no push for any.
    const odd = async (user_id: string, onWorkout: boolean, onCardio: boolean, finished: boolean) => {
      const id = crypto.randomUUID();
      const w = await admin.from("workouts").insert({ id, user_id, programme_id: "free", day_id: "import", title: "Run", performed_on: midweek, duration_min: 30, finished_at: finished ? new Date().toISOString() : null, ...(onWorkout ? { imported_from: "Strava" } : {}) });
      if (w.error) throw new Error(`workouts: ${w.error.message}`);
      const c = await admin.from("cardio_sessions").insert({ user_id, workout_id: id, performed_on: midweek, tracking_type: "cardio", activity: "run", duration_sec: 1800, distance_km: 6, source: onCardio ? "Strava" : "GPS" });
      if (c.error) throw new Error(`cardio_sessions: ${c.error.message}`);
    };
    await odd(rowOnly, true, false, true);
    await odd(cardioOnly, false, true, true);
    await odd(unfinished, false, false, false);
    const xp = await admin.from("xp_events").insert({ user_id: xavi, type: "water_target_hit", xp: 10, event_on: midweek, week_key: "2026-W01", month_key: midweek.slice(0, 7) });
    if (xp.error) throw new Error(`xp_events: ${xp.error.message}`);

    const first = await admin.rpc("run_recap_pushes", { at });
    check("recap push: the job runs", first.error === null, first.error?.message);
    let rows = await recapRows(all);
    // This week's pushes. When this Monday is the 1st or 2nd, a Wrapped push may be queued too: that has its own check.
    const count = (id: string) => rows.filter((r) => r.user_id === id && r.payload.type === "week" && r.payload.period === monday).length;
    check("recap push: a member with a recap gets exactly one", count(ada) === 1 && rows.find((r) => r.user_id === ada)?.payload.period === monday, rows.filter((r) => r.user_id === ada));
    const adaPayload = rows.find((r) => r.user_id === ada)?.payload as Record<string, unknown> | undefined;
    check("recap push: the payload is only its type and period", !!adaPayload && Object.keys(adaPayload).sort().join() === "period,type" && adaPayload["type"] === "week" && adaPayload["period"] === monday, adaPayload);
    check("recap push: nothing for a member with nothing last week", count(nia) === 0);
    check("recap push: nothing for Strava alone", count(sol) === 0);
    check("recap push: nothing with the switch off", count(off) === 0 && count(minOff) === 0);
    check("recap push: an under 18 with the switch on gets one", count(minOn) === 1);
    check("recap push: XP alone counts", count(xavi) === 1);
    check("recap push: nothing for Strava marked only on the workout", count(rowOnly) === 0);
    check("recap push: nothing for Strava marked only on its cardio session", count(cardioOnly) === 0);
    check("recap push: nothing for a workout never finished", count(unfinished) === 0);
    check("recap push: a Sunday start looks at the Sunday week", count(sunny) === 1 && count(monty) === 0, { sunny: count(sunny), monty: count(monty) });
    check("recap push: with no saved start, only the days both weeks share", count(nora) === 0);

    const thisWeek = (list: typeof rows) => list.filter((r) => r.payload.type === "week" && r.payload.period === monday);
    const again = await admin.rpc("run_recap_pushes", { at });
    const catchUp = await admin.rpc("run_recap_pushes", { at: `${addDays(monday, 1)}T20:00:00Z` });
    const before = thisWeek(rows).length;
    rows = await recapRows(all);
    check("recap push: a re-run, or the catch-up day, queues nothing more", again.error === null && catchUp.error === null && thisWeek(rows).length === before, { before, after: thisWeek(rows).length });
    const nextMonday = addDays(monday, 7);
    await admin.rpc("run_recap_pushes", { at: `${nextMonday}T07:30:00Z` });
    check("recap push: nothing before 09:00 UK on the next Monday", !(await recapRows(all)).some((r) => r.payload.type === "week" && r.payload.period === nextMonday));

    // Wrapped: on the 1st, for last month. Ada's workout is in the month of `midweek`.
    const month = midweek.slice(0, 7);
    const [y, m] = month.split("-").map(Number);
    const firstOfNext = m === 12 ? `${y! + 1}-01-01` : `${y}-${String(m! + 1).padStart(2, "0")}-01`;
    await admin.rpc("run_recap_pushes", { at: `${firstOfNext}T10:00:00Z` });
    const months = (await recapRows(all)).filter((r) => r.payload.type === "month");
    check("recap push: Wrapped goes once to members with last month in it", months.some((r) => r.user_id === ada && r.payload.period === month) && !months.some((r) => r.user_id === nia || r.user_id === sol || r.user_id === off), months.map((r) => [r.user_id === ada ? "ada" : r.user_id, r.payload.period]));
    // Only this week's pushes go through the sender below.
    const others = (await recapRows(all)).filter((r) => !(r.payload.type === "week" && r.payload.period === monday));
    if (others.length) await admin.from("notification_queue").delete().in("id", others.map((r) => r.id));

    // The sender: quiet hours for Quinn now, Cap already at 10 today.
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
    const hh = (h: number) => `${String((h + 24) % 24).padStart(2, "0")}:00`;
    await admin.from("notification_settings").update({ quiet_hours_enabled: true, quiet_hours_start: hh(hour), quiet_hours_end: hh(hour + 3) }).eq("user_id", quinn);
    const now = new Date().toISOString();
    const capRows = Array.from({ length: 10 }, () => ({ user_id: cap, kind: "nudge", payload: {}, state: "sent", decided_at: now, local_test: true }));
    const capInsert = await admin.from("notification_queue").insert(capRows);
    if (capInsert.error) throw new Error(`cap rows: ${capInsert.error.message}`);
    // Min turns the switch off after it was queued: the sender checks it again.
    await admin.from("notification_settings").update({ recaps: false }).eq("user_id", minOn);
    await admin.from("notification_queue").update({ local_test: true }).eq("kind", "recap").in("user_id", all);
    await drain(admin as unknown as Parameters<typeof drain>[0], { expoUrl, testRows: true, receiptsAfter: "0 seconds" });

    rows = await recapRows(all);
    const state = (id: string) => rows.find((r) => r.user_id === id);
    const toAda = sent.filter((s) => s.to === tokens("Ada"));
    check("recap push: sent once, with the fixed words", toAda.length === 1 && toAda[0]!.title === "Your weekly recap is ready" && toAda[0]!.body === "See how last week went.", toAda);
    check("recap push: a tap opens the weekly recap", toAda[0]?.data.url === "/recap" && toAda[0]?.data.kind === "recap", toAda[0]?.data);
    check("recap push: the words carry no number", sent.filter((s) => s.data.kind === "recap").every((s) => !/\d/.test(`${s.title} ${s.body}`)));
    check("recap push: quiet hours hold it", state(quinn)?.state === "held" && state(quinn)?.send_after !== null, state(quinn));
    check("recap push: the daily cap of 10 holds", state(cap)?.state === "dropped" && state(cap)?.reason === "daily-cap", state(cap));
    check("recap push: switched off before sending, it is dropped", state(minOn)?.state === "dropped" && state(minOn)?.reason === "switched-off", state(minOn));
    check("recap push: XP-only and Sunday-week members get theirs", state(xavi)?.state === "sent" && state(sunny)?.state === "sent", { xavi: state(xavi), sunny: state(sunny) });

    // An under 18 with it on gets it like anyone: it is not social, messaging or an offer.
    await admin.from("notification_settings").update({ recaps: true }).eq("user_id", minOn);
    await admin.from("notification_queue").delete().eq("kind", "recap").eq("user_id", minOn);
    const teen = await admin.from("notification_queue").insert({ user_id: minOn, kind: "recap", payload: { type: "month", period: "2026-12" }, local_test: true }).select("id").single();
    await drain(admin as unknown as Parameters<typeof drain>[0], { expoUrl, testRows: true, receiptsAfter: "0 seconds" });
    const toMin = sent.filter((s) => s.to === tokens("Min"));
    check("recap push: an under 18 with the switch on gets it, and Wrapped opens Wrapped", teen.error === null && toMin.length === 1 && toMin[0]!.data.url === "/wrapped" && toMin[0]!.title === "Your Wrapped is ready", toMin);

    // Members cannot queue one, run the job or read the plan, signed out or signed in.
    const anon = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const anonRun = await anon.rpc("run_recap_pushes", {});
    const email = `recap-ada2-${run}@example.com`;
    const password = `Recap-${run}-${crypto.randomUUID()}`;
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Eve", date_of_birth: "1990-01-01" } });
    if (made.error) throw made.error;
    users.push(made.data.user.id);
    const eve = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    await eve.auth.signInWithPassword({ email, password });
    const eveRun = await eve.rpc("run_recap_pushes", { at });
    const evePlan = await eve.rpc("recap_push_plan", { at });
    const eveQueue = await eve.from("notification_queue").insert({ user_id: made.data.user.id, kind: "recap", payload: { type: "week", period: "2099-01-05" } });
    check("recap push: only the server can run the job", anonRun.error !== null && eveRun.error !== null, { anon: anonRun.error?.message, member: eveRun.error?.message });
    check("recap push: a member cannot read the job's plan", evePlan.error !== null);
    check("recap push: a member cannot queue a recap push", eveQueue.error !== null);
  } finally {
    fake.stop(true);
    for (const id of users) await admin.auth.admin.deleteUser(id);
  }
}
