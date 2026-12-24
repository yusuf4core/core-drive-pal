// Live check of the push sender (supabase/functions/push-send/drain.ts) against the real database and a fake Expo
// push service on this machine. Every row it queues carries local_test, and it drains only those rows (testRows), so
// nobody else's pushes are touched and the every-minute cron never takes its rows. It then checks the deployed
// function refuses anyone without the cron's secret. Run by test:functions.
import "../scripts/not-live";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { drain } from "../../../supabase/functions/push-send/drain";
import { recapPushChecks } from "./recap-push";

type Check = (name: string, pass: boolean, detail?: unknown) => void;
type Sent = { to: string; title: string; body: string; data: { url: string; kind: string } };

export async function pushSendChecks(url: string, publishable: string, admin: SupabaseClient, check: Check): Promise<void> {
  const run = Date.now().toString(36);
  const users: string[] = [];
  const sent: Sent[] = [];
  const tokens = (label: string) => `ExponentPushToken[push${label}${run}]`;
  const ticketOf = new Map<string, string>();

  // The fake Expo: tickets for every push, DeviceNotRegistered for the dead phone, and a rate limit on one receipt.
  const fake = Bun.serve({
    port: 0,
    async fetch(req) {
      const path = new URL(req.url).pathname;
      const body = await req.json();
      if (path.endsWith("/send")) {
        const data = (body as Sent[]).map((m) => {
          sent.push(m);
          if (m.to === tokens("dead")) return { status: "error", message: "not registered", details: { error: "DeviceNotRegistered" } };
          const id = crypto.randomUUID();
          ticketOf.set(id, m.to);
          return { status: "ok", id };
        });
        return Response.json({ data });
      }
      if (path.endsWith("/getReceipts")) {
        const data: Record<string, unknown> = {};
        for (const id of (body as { ids: string[] }).ids) {
          data[id] = ticketOf.get(id) === tokens("minor") ? { status: "error", details: { error: "MessageRateExceeded" } } : { status: "ok" };
        }
        return Response.json({ data });
      }
      return new Response("no", { status: 404 });
    },
  });
  const expoUrl = `http://localhost:${fake.port}`;

  async function member(label: string, born: string) {
    const email = `push-${label}-${run}@example.com`;
    const password = `Push-${run}-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: born } });
    if (error) throw error;
    users.push(data.user.id);
    const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    return { id: data.user.id, client };
  }
  const queue = (user_id: string, kind: string, payload: Record<string, unknown>, created_at?: string) =>
    admin.from("notification_queue").insert({ user_id, kind, payload, local_test: true, ...(created_at ? { created_at } : {}) }).select("id").single().then((r) => r.data!.id as string);
  const stateOf = async (id: string) => (await admin.from("notification_queue").select("state, reason, send_after").eq("id", id).single()).data as { state: string; reason: string | null; send_after: string | null };

  try {
    const minorBorn = new Date(Date.now() - 17 * 365.25 * 86_400_000).toISOString().slice(0, 10);
    const adult = await member("Ada", "1990-01-01");
    const minor = await member("Min", minorBorn);
    const quiet = await member("Quinn", "1990-01-01");
    const friend = await member("Sam", "1990-01-01");
    const blocker = await member("Bea", "1990-01-01");

    // Quiet hours: off for Ada and Min so the time of day can't matter; on now for Quinn.
    const london = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(new Date());
    const hour = Number(london);
    const hh = (h: number) => `${String((h + 24) % 24).padStart(2, "0")}:00`;
    await admin.from("notification_settings").update({ quiet_hours_enabled: false }).in("user_id", [adult.id, minor.id]);
    await admin.from("notification_settings").update({ quiet_hours_enabled: true, quiet_hours_start: hh(hour), quiet_hours_end: hh(hour + 3) }).eq("user_id", quiet.id);

    // Phones, registered as the app does. Ada has two: one Expo will say is gone.
    const reg = async (c: SupabaseClient, token: string, platform: "ios" | "android") => (await c.rpc("register_device", { token, device_platform: platform, version: "test" })).error;
    check("push: a member registers their phone", (await reg(adult.client, tokens("ada"), "ios")) === null);
    await reg(adult.client, tokens("dead"), "android");
    await reg(minor.client, tokens("minor"), "android");
    await reg(quiet.client, tokens("quiet"), "ios");
    const forged = await reg(adult.client, "not a token", "ios");
    check("push: a made-up token is refused", forged !== null);
    // The same phone signing in as someone else moves to them: Sam takes over Quinn's old phone and gives it back.
    await reg(friend.client, tokens("quiet"), "ios");
    const moved = await admin.from("devices").select("user_id").eq("push_token", tokens("quiet")).single();
    check("push: a phone moves to the member now signed in on it", moved.data?.user_id === friend.id, moved.data);
    await friend.client.rpc("unregister_device", { token: tokens("quiet") });
    check("push: signing out removes the phone", ((await admin.from("devices").select("id").eq("push_token", tokens("quiet"))).data ?? []).length === 0);
    await reg(quiet.client, tokens("quiet"), "ios");
    const others = await adult.client.from("devices").select("id").eq("user_id", minor.id);
    check("push: a member cannot read another member's phones", (others.data ?? []).length === 0, others.error?.message);
    const pm = await adult.client.from("push_messages").select("id");
    check("push: members cannot read push_messages", pm.error !== null || (pm.data ?? []).length === 0);

    await blocker.client.from("blocks").insert({ user_id: blocker.id, blocked_id: adult.id });
    const chat = crypto.randomUUID();
    const twoDaysAgo = new Date(Date.now() - 48 * 3_600_000).toISOString();
    const q = {
      request: await queue(adult.id, "friend_request", { from: friend.id }),
      blocked: await queue(adult.id, "nudge", { from: blocker.id }),
      first: await queue(adult.id, "message", { chat, from: friend.id, kind: "text" }, new Date(Date.now() - 60_000).toISOString()),
      second: await queue(adult.id, "message", { chat, from: friend.id, kind: "text" }),
      stale: await queue(adult.id, "comment", { from: friend.id, post: crypto.randomUUID() }, twoDaysAgo),
      minorSocial: await queue(minor.id, "friend_request", { from: friend.id }),
      minorLeague: await queue(minor.id, "league_result", { outcome: "promoted", tier: "Silver", rank: 2 }),
      held: await queue(quiet.id, "league_result", { outcome: "stayed", tier: "Bronze" }),
    };
    // The app's button: Bea has no phone, so the cron drops her test push and nothing goes to Expo.
    const test = await blocker.client.rpc("send_test_push");
    check("push: a member can queue a test push to themselves", test.error === null, test.error?.message);
    await queue(adult.id, "test", {});
    // A phone row that isn't an Expo token (made by hand, as the RLS test does) is never sent to, so never removed.
    const fake = await admin.from("devices").insert({ user_id: blocker.id, push_token: `token-${run}-fake`, platform: "android" }).select("id").single();
    await queue(blocker.id, "test", {});

    const first = await drain(admin as unknown as Parameters<typeof drain>[0], { expoUrl, testRows: true, receiptsAfter: "0 seconds" });
    const toAda = sent.filter((m) => m.to === tokens("ada"));
    check("push: sends what is due, to every phone", sent.length === 7 && toAda.length === 3, { sent: sent.length, report: first });
    const fakeKept = await admin.from("devices").select("id").eq("id", fake.data?.id ?? "");
    check("push: a phone without an Expo token gets nothing and is kept", !sent.some((m) => m.to === `token-${run}-fake`) && fakeKept.data?.length === 1, fake.error?.message);
    const message = toAda.find((m) => m.data.kind === "message");
    check("push: a message push shows only who sent it", message?.title === "Sam" && message?.body === "Sent you a message.", message);
    check("push: a tap opens the chat", message?.data.url === `/squad/chat/${chat}`, message?.data);
    check("push: several messages in one chat become one push", toAda.filter((m) => m.data.kind === "message").length === 1 && (await stateOf(q.first)).reason === "folded");
    check("push: friend request worded and linked", toAda.some((m) => m.body === "Sam wants to be friends on 4Core." && m.data.url === "/squad?segment=friends"));
    check("push: the test push arrives", toAda.some((m) => m.title === "Test push"));
    check("push: nothing from a member with a block", (await stateOf(q.blocked)).reason === "blocked");
    check("push: a stale item is dropped", (await stateOf(q.stale)).reason === "stale");
    check("push: under 18s get no social pushes until they turn them on", (await stateOf(q.minorSocial)).reason === "under-18");
    check("push: under 18s still get their league result", sent.some((m) => m.to === tokens("minor") && m.title === "Up to Silver"));
    const held = await stateOf(q.held);
    check("push: quiet hours hold it until they end", held.state === "held" && held.send_after !== null && new Date(held.send_after).getTime() > Date.now(), held);
    check("push: a phone Expo says is gone is removed", ((await admin.from("devices").select("id").eq("push_token", tokens("dead"))).data ?? []).length === 0);

    // A second run: receipts. Nothing is sent twice; the rate-limited one waits to go round again.
    const before = sent.length;
    const second = await drain(admin as unknown as Parameters<typeof drain>[0], { expoUrl, testRows: true, receiptsAfter: "0 seconds" });
    check("push: a second run sends nothing twice", sent.length === before, { sent: sent.length - before, report: second });
    const retry = (await admin.from("push_messages").select("state, next_attempt_at, attempts").eq("user_id", minor.id).single()).data;
    check("push: a rate-limited receipt is retried later, not now", retry?.state === "pending" && new Date(retry.next_attempt_at).getTime() > Date.now(), retry);
    const ok = (await admin.from("push_messages").select("receipt_checked_at").eq("user_id", adult.id).eq("state", "sent")).data ?? [];
    check("push: receipts are checked", ok.length === 3 && ok.every((r) => r.receipt_checked_at), ok);

    const anon = await fetch(`${url}/functions/v1/push-send`, { method: "POST", headers: { "Content-Type": "application/json", apikey: publishable }, body: "{}" });
    check("push-send: refuses a call without the cron's secret", anon.status === 401, anon.status);
    const wrong = await fetch(`${url}/functions/v1/push-send`, { method: "POST", headers: { "Content-Type": "application/json", "x-push-secret": "wrong" }, body: "{}" });
    check("push-send: refuses a wrong secret", wrong.status === 401, wrong.status);
  } finally {
    fake.stop(true);
    for (const id of users) await admin.auth.admin.deleteUser(id);
  }
}

if (import.meta.main) {
  const url = process.env["SUPABASE_URL"]!;
  const admin = createClient(url, process.env["SUPABASE_SECRET_KEY"]!, { auth: { persistSession: false, autoRefreshToken: false } });
  const results: Array<[string, boolean, string | undefined]> = [];
  await pushSendChecks(url, process.env["SUPABASE_PUBLISHABLE_KEY"]!, admin, (n, p, d) => results.push([n, p, d === undefined ? undefined : JSON.stringify(d)]));
  await recapPushChecks(url, process.env["SUPABASE_PUBLISHABLE_KEY"]!, admin, (n, p, d) => results.push([n, p, d === undefined ? undefined : JSON.stringify(d)]));
  for (const [n, p, d] of results) console.log(`${p ? "PASS" : "FAIL"}  ${n}${p || !d ? "" : `  ${d}`}`);
  if (results.some(([, p]) => !p)) process.exit(1);
}
