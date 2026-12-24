// What every Squad action shares: who the member is, and the check every word goes through before anyone sees it.
import { HELD_COPY, isHeldRepeat, isTestData, itemWords, moderateText, topicVerdict, urgentFoundBy, type AiVerdict, type HeldKind, type SupportKind } from "../../../packages/core/src/moderation.ts";
import { ageOn } from "../../../packages/core/src/signup.ts";
import { checkTextWithAi } from "../_shared/ai-moderation.ts";
import { alertTeam } from "../_shared/alerts.ts";
import { adminClient, json } from "../_shared/http.ts";
import { t } from "../_shared/i18n.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PAUSED = () => t("errors:server.squadPaused");

export type Admin = ReturnType<typeof adminClient>;
export type Body = Record<string, unknown>;
export type Me = { id: string; token: string };

export const no = (reason: string, extra: Record<string, unknown> = {}) => json({ ok: false, reason, ...extra });
export const text = (x: unknown) => (typeof x === "string" ? x : "");
export const isUuid = (x: unknown): x is string => typeof x === "string" && UUID.test(x);

export type Who = { age: number; squadOn: boolean; postsOn: boolean; messagesOn: boolean; suspended: boolean };
export async function member(admin: Admin, id: string): Promise<Who> {
  const [profile, settings, pause] = await Promise.all([
    admin.from("profiles").select("date_of_birth").eq("id", id).single(),
    admin.from("settings").select("squad_on, posts_on, messages_on").eq("user_id", id).single(),
    admin.from("squad_suspensions").select("until").eq("user_id", id).gt("until", new Date().toISOString()).maybeSingle(),
  ]);
  if (profile.error || settings.error) throw new Error("Could not read the member.");
  return {
    age: ageOn(profile.data.date_of_birth, new Date()),
    squadOn: settings.data.squad_on as boolean,
    postsOn: settings.data.posts_on as boolean,
    messagesOn: (settings.data.messages_on as boolean | undefined) ?? true,
    suspended: Boolean(pause.data),
  };
}

/**
 * A verdict for the moderation queue, with the mark of the check that made it: "ai" for the moderation service
 * (OpenAI), "word-filter" for our own word filter. A team alert says which check found an item from this mark
 * (urgentFoundBy), so it is part of the type, never left to whatever object is passed.
 */
export type HeldVerdict = AiVerdict & { mark: string };

/** support: which help the writer should see, if any. held: what goes to the moderation queue. */
export type Checked = { ok: true; text: string; mark: string; support: SupportKind | null } | { ok: false; reason: string; support?: SupportKind | null; held?: HeldVerdict };

/**
 * The words, as others would see them: the word filter (mild words starred, strong ones and under-18 contact details
 * stopped), then AI moderation. Held words are not saved anywhere others can see them.
 */
export async function checkWords(raw: string, max: number, age: number, kind: HeldKind): Promise<Checked> {
  const basic = moderateText(raw.slice(0, max * 2), age);
  // A topic Squad never carries (eating disorders, weight cuts, steroids) is held for the queue, not just refused.
  if (!basic.ok) return basic.hold ? { ok: false, reason: basic.reason, support: basic.support ?? null, held: { ...topicVerdict(basic.hold, basic.support), mark: "word-filter" } } : basic;
  if (basic.text.length > max) return { ok: false, reason: t("errors:server.keepItUnder", { max }) };
  const ai = await checkTextWithAi(basic.text);
  if (ai.held) return { ok: false, reason: HELD_COPY[kind], support: ai.support, held: ai };
  return { ok: true, text: basic.text, mark: ai.mark, support: basic.support };
}

/** Keeps a copy of what was held for the moderation queue, and tells the team at once when it is urgent. */
export async function hold(admin: Admin, item: { kind: HeldKind | "photo"; userId: string; targetId?: string | null; content: Record<string, unknown>; verdict: HeldVerdict }): Promise<void> {
  // The same words again from the same member, soon after: one item with a count, and no second alert.
  if (item.kind !== "photo") {
    let open = admin.from("held_items").select("id, user_id, kind, target_id, content, last_at, status, repeats").eq("user_id", item.userId).eq("kind", item.kind).eq("status", "open");
    open = item.targetId ? open.eq("target_id", item.targetId) : open.is("target_id", null);
    const recent = await open.order("last_at", { ascending: false }).limit(5);
    if (recent.error) throw new Error(recent.error.message);
    const now = Date.now();
    const next = { userId: item.userId, kind: item.kind, targetId: item.targetId ?? null, text: itemWords(item.content), at: now };
    const same = (recent.data ?? []).find((h) => isHeldRepeat({ userId: h.user_id, kind: h.kind, targetId: h.target_id, text: itemWords(h.content as Record<string, unknown>), lastAt: Date.parse(h.last_at), status: h.status }, next));
    if (same) {
      const { error } = await admin.from("held_items").update({ repeats: same.repeats + 1, last_at: new Date(now).toISOString() }).eq("id", same.id);
      if (error) throw new Error(error.message);
      return;
    }
  }
  const { data, error } = await admin
    .from("held_items")
    .insert({ kind: item.kind, user_id: item.userId, target_id: item.targetId ?? null, content: item.content, reasons: item.verdict.reasons, urgent: item.verdict.urgent, support: item.verdict.support !== null })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const what = item.kind === "group" ? "group name" : item.kind;
  if (!item.verdict.urgent && !item.verdict.support) return;
  // Accounts made by tests and simulator runs are marked test data: their alerts are logged, not emailed.
  const author = await admin.auth.admin.getUserById(item.userId);
  const testData = isTestData(author.data.user?.app_metadata);
  if (item.verdict.urgent) await alertTeam({ kind: "minors", itemId: data.id, what, foundBy: urgentFoundBy(item.verdict) }, { testData });
  else if (item.verdict.support) await alertTeam({ kind: item.verdict.support, itemId: data.id, what }, { testData });
}

/** Refuses held words: holds them, and answers the sender kindly, with help if they may need it. */
export async function refuseWords(admin: Admin, me: { id: string }, checked: Extract<Checked, { ok: false }>, kind: HeldKind, targetId: string | null, content: Record<string, unknown>) {
  if (checked.held) await hold(admin, { kind, userId: me.id, targetId, content, verdict: checked.held });
  return no(checked.reason, checked.support ? { support: checked.support } : {});
}


/** Someone may need help: they see where to find it, and the team is told. */
export async function raiseSupport(admin: Admin, kind: "post" | "comment" | "message" | "share_link", id: string, userId: string, content: Record<string, string>, support: SupportKind) {
  const note = support === "eating" ? "Raised automatically: may be struggling with eating" : "Raised automatically: may hurt themself";
  const { error } = await admin.from("reports").insert({ kind, subject_id: id, reported_id: userId, reason: "self-harm", note, content });
  if (error) console.error("Could not raise a support report", error.message);
}
