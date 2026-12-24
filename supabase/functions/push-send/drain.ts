// One run of the push sender: decide what is due in notification_queue, send it through Expo's push service, and
// check receipts. Plain fetch and a Supabase client passed in, so packages/api/tests/push.ts can run it against a fake
// Expo endpoint. The rules are packages/core/src/push.ts; the words are push-text.ts, in each member's own language.
// The parts of a Supabase client this uses, so it type-checks in Deno (npm: client) and in packages/api (Bun) alike.
type Result = { data: unknown; error: { message: string } | null };
type Filter = PromiseLike<Result> & { in(column: string, values: string[]): Filter; eq(column: string, value: string): Filter };
export type SupabaseClient = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<Result>; from(table: string): { select(columns: string): Filter } };
import { resolveLanguage } from "../../../packages/core/src/i18n.ts";
import { DEFAULT_NOTIFICATIONS, prefsFromAccount, defaultPrefs } from "../../../packages/core/src/preferences.ts";
import { countsTowardsCap, decidePush, EXPO_BATCH, expoErrorAction, foldMessages, PUSH_ATTEMPTS, pushFrom, pushLink, pushRetryDelaySec, type PushRecipient, type QueueItem } from "../../../packages/core/src/push.ts";
import { queuedPushText } from "../../../packages/core/src/push-text.ts";
import { readCoachSwitches } from "../../../packages/core/src/coach-push.ts";

export type DrainOptions = {
  /** Expo's push API, or a fake one in tests. */
  expoUrl?: string;
  /** EXPO_ACCESS_TOKEN, if push security is on for the Expo project. */
  expoToken?: string | null;
  /** Items to decide in one run. */
  batch?: number;
  /** Only rows the live test queued (notification_queue.local_test). The cron run takes only the rest. */
  testRows?: boolean;
  /** How long after sending to ask Expo for receipts. Expo suggests 15 minutes; the test asks at once. */
  receiptsAfter?: string;
  now?: () => Date;
};

export type DrainReport = { decided: number; sent: number; held: number; dropped: number; delivered: number; retried: number; failed: number; devicesRemoved: number; receipts: number };

const EXPO = "https://exp.host/--/api/v2/push";

type Row = { id: string; user_id: string; kind: QueueItem["kind"]; payload: Record<string, unknown>; created_at: string };
type RecipientRow = { user_id: string; minor: boolean; time_zone: string; language: string | null; notifications: Record<string, unknown> | null; sent_today: number; blocked: string[]; devices: Array<{ id: string }> };
type Ticket = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };

async function expo<T>(url: string, token: string | null | undefined, body: unknown): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as { data?: T } | null;
    return { ok: res.ok, status: res.status, data: json?.data ?? null };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

const later = (now: Date, attempt: number) => new Date(now.getTime() + pushRetryDelaySec(attempt) * 1000).toISOString();

/** Step 1: decide every due item and write a push_messages row per phone for those that go. */
async function decide(db: SupabaseClient, now: Date, batch: number, testRows: boolean, report: DrainReport): Promise<void> {
  const { data: leased, error } = await db.rpc("push_lease", { n: batch, test_rows: testRows });
  if (error) throw new Error(`push_lease: ${error.message}`);
  const rows = (leased ?? []) as Row[];
  if (!rows.length) return;
  const items: QueueItem[] = rows.map((r) => ({ id: r.id, userId: r.user_id, kind: r.kind, payload: r.payload ?? {}, createdAt: r.created_at }));
  const { keep, folded } = foldMessages([...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));

  const userIds = [...new Set(keep.map((i) => i.userId))];
  const { data: people, error: peopleError } = await db.rpc("push_recipients", { ids: userIds });
  if (peopleError) throw new Error(`push_recipients: ${peopleError.message}`);
  const recipients = new Map(((people ?? []) as RecipientRow[]).map((r) => [r.user_id, r]));

  // Names for the words: who it is from, and the group. Never anything anyone wrote.
  const fromIds = [...new Set(keep.map(pushFrom).filter((x): x is string => !!x))];
  const groupIds = [...new Set(keep.map((i) => i.payload["group"]).filter((x): x is string => typeof x === "string"))];
  const [{ data: names }, { data: groups }] = await Promise.all([
    fromIds.length ? db.from("profiles").select("id, first_name").in("id", fromIds) : Promise.resolve({ data: [] }),
    groupIds.length ? db.from("groups").select("id, name").in("id", groupIds) : Promise.resolve({ data: [] }),
  ]);
  const nameOf = new Map(((names ?? []) as Array<{ id: string; first_name: string | null }>).map((p) => [p.id, p.first_name?.trim() || null]));
  const groupOf = new Map(((groups ?? []) as Array<{ id: string; name: string }>).map((g) => [g.id, g.name]));

  const sentToday = new Map<string, number>();
  const decisions: Array<Record<string, unknown>> = folded.map((id) => ({ id, state: "dropped", reason: "folded" }));
  report.dropped += folded.length;
  for (const item of keep) {
    const r = recipients.get(item.userId);
    if (!r) {
      decisions.push({ id: item.id, state: "dropped", reason: "no-member" });
      report.dropped++;
      continue;
    }
    const prefs = prefsFromAccount(null, r.notifications, { ...defaultPrefs(null), notifications: DEFAULT_NOTIFICATIONS }).notifications;
    const count = sentToday.get(r.user_id) ?? r.sent_today;
    const to: PushRecipient = { minor: r.minor, prefs, timeZone: r.time_zone, sentToday: count, blocked: new Set(r.blocked ?? []), hasDevice: (r.devices ?? []).length > 0, coach: readCoachSwitches(r.notifications) };
    const decision = decidePush(item, to, now);
    if (decision.action === "hold") {
      decisions.push({ id: item.id, state: "held", send_after: decision.until });
      report.held++;
    } else if (decision.action === "drop") {
      decisions.push({ id: item.id, state: "dropped", reason: decision.reason });
      report.dropped++;
    } else {
      const from = pushFrom(item);
      const group = typeof item.payload["group"] === "string" ? item.payload["group"] : null;
      const text = queuedPushText(item.kind, item.payload, { from: from ? nameOf.get(from) ?? null : null, group: group ? groupOf.get(group) ?? null : null }, resolveLanguage(r.language, []));
      const link = pushLink(item);
      decisions.push({ id: item.id, state: "sent", messages: r.devices.map((d) => ({ device_id: d.id, title: text.title, body: text.body, link })) });
      if (countsTowardsCap(item)) sentToday.set(r.user_id, count + 1);
      report.sent++;
    }
  }
  const { data: applied, error: applyError } = await db.rpc("push_apply", { decisions });
  if (applyError) throw new Error(`push_apply: ${applyError.message}`);
  report.decided += Number(applied) || 0;
}

/** Step 2: hand due pushes to Expo, up to 100 a request. */
async function send(db: SupabaseClient, now: Date, url: string, token: string | null | undefined, testRows: boolean, report: DrainReport): Promise<void> {
  for (let round = 0; round < 10; round++) {
    const { data, error } = await db.rpc("push_take", { n: EXPO_BATCH, test_rows: testRows });
    if (error) throw new Error(`push_take: ${error.message}`);
    const taken = (data ?? []) as Array<{ id: string; token: string; title: string; body: string; link: string; kind: string; attempts: number }>;
    if (!taken.length) return;
    const messages = taken.map((m) => ({ to: m.token, title: m.title, body: m.body, data: { url: m.link, kind: m.kind }, sound: "default", priority: "high", channelId: "default" }));
    const res = await expo<Ticket[]>(`${url}/send`, token, messages);
    const results: Array<Record<string, unknown>> = [];
    const remove = new Set<string>();
    taken.forEach((m, i) => {
      const ticket = res.ok && Array.isArray(res.data) ? res.data[i] : undefined;
      if (ticket?.status === "ok") {
        results.push({ id: m.id, state: "sent", ticket_id: ticket.id });
        report.delivered++;
        return;
      }
      // No ticket. Expo answered 429 or 5xx: it did not take them, so they can go again. No answer at all (the
      // connection dropped): Expo may have them already, so they are not sent again.
      const err = ticket?.status === "error" ? ticket.details?.error ?? "Unknown" : undefined;
      const action = ticket ? expoErrorAction(err) : res.status === 429 || res.status >= 500 ? "retry" : "give-up";
      if (action === "remove-device") {
        remove.add(m.token);
        results.push({ id: m.id, state: "failed", error: err });
        report.failed++;
      } else if (action === "retry" && m.attempts < PUSH_ATTEMPTS) {
        results.push({ id: m.id, state: "pending", error: err ?? `http ${res.status}`, next_attempt_at: later(now, m.attempts) });
        report.retried++;
      } else {
        results.push({ id: m.id, state: "failed", error: err ?? `http ${res.status}` });
        report.failed++;
      }
    });
    const removeIds = remove.size ? await deviceIds(db, [...remove]) : [];
    report.devicesRemoved += removeIds.length;
    const { error: recordError } = await db.rpc("push_record", { results, remove_devices: removeIds });
    if (recordError) throw new Error(`push_record: ${recordError.message}`);
  }
}

async function deviceIds(db: SupabaseClient, tokens: string[]): Promise<string[]> {
  const { data } = await db.from("devices").select("id").in("push_token", tokens);
  return ((data ?? []) as Array<{ id: string }>).map((d) => d.id);
}

/** Step 3: receipts. A phone Expo says is gone is removed; a rate-limited push goes round again; the rest are done. */
async function receipts(db: SupabaseClient, now: Date, url: string, token: string | null | undefined, testRows: boolean, after: string | undefined, report: DrainReport): Promise<void> {
  const { data, error } = await db.rpc("push_receipts_due", { n: 1000, test_rows: testRows, ...(after ? { older_than: after } : {}) });
  if (error) throw new Error(`push_receipts_due: ${error.message}`);
  const due = (data ?? []) as Array<{ id: string; ticket_id: string; sent_at: string; attempts: number }>;
  if (!due.length) return;
  const res = await expo<Record<string, { status: "ok" } | { status: "error"; details?: { error?: string } }>>(`${url}/getReceipts`, token, { ids: due.map((d) => d.ticket_id) });
  if (!res.ok || !res.data) return;
  const results: Array<Record<string, unknown>> = [];
  const removeQueue: string[] = [];
  for (const d of due) {
    const receipt = res.data[d.ticket_id];
    if (!receipt) {
      // Expo keeps receipts for a day. Past that there is nothing more to learn.
      if (now.getTime() - new Date(d.sent_at).getTime() > 23 * 3_600_000) results.push({ id: d.id, state: "sent", receipt_checked: true });
      continue;
    }
    report.receipts++;
    if (receipt.status === "ok") {
      results.push({ id: d.id, state: "sent", receipt_checked: true });
      continue;
    }
    const action = expoErrorAction(receipt.details?.error ?? "Unknown");
    if (action === "remove-device") {
      removeQueue.push(d.id);
      results.push({ id: d.id, state: "failed", error: receipt.details?.error, receipt_checked: true });
    } else if (action === "retry" && d.attempts < PUSH_ATTEMPTS) {
      results.push({ id: d.id, state: "pending", error: receipt.details?.error, next_attempt_at: later(now, d.attempts), receipt_checked: true });
      report.retried++;
    } else results.push({ id: d.id, state: "failed", error: receipt.details?.error, receipt_checked: true });
  }
  let removeIds: string[] = [];
  if (removeQueue.length) {
    const { data: rows } = await db.from("push_messages").select("device_id").in("id", removeQueue);
    removeIds = [...new Set(((rows ?? []) as Array<{ device_id: string }>).map((r) => r.device_id))];
    report.devicesRemoved += removeIds.length;
  }
  const { error: recordError } = await db.rpc("push_record", { results, remove_devices: removeIds });
  if (recordError) throw new Error(`push_record: ${recordError.message}`);
}

/** One run: receipts first (so dead phones go before anything else is sent to them), then decide, then send. */
export async function drain(db: SupabaseClient, options: DrainOptions = {}): Promise<DrainReport> {
  const now = options.now ?? (() => new Date());
  const url = options.expoUrl ?? EXPO;
  const report: DrainReport = { decided: 0, sent: 0, held: 0, dropped: 0, delivered: 0, retried: 0, failed: 0, devicesRemoved: 0, receipts: 0 };
  const testRows = options.testRows ?? false;
  await receipts(db, now(), url, options.expoToken, testRows, options.receiptsAfter, report);
  for (let round = 0; round < 5; round++) {
    const before = report.decided;
    await decide(db, now(), options.batch ?? 500, testRows, report);
    if (report.decided === before) break;
  }
  await send(db, now(), url, options.expoToken, testRows, report);
  return report;
}
