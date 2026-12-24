// The notifications inbox: what the push sender sent this member, read from notification_queue (members may select
// their own rows: "Own rows: select" in 20261217100000_squad.sql), plus what the rules in packages/core/src/inbox.ts
// need to word and place each row: who they blocked, the first names and groups they can see, their chats and friends.
// Only sent items are read (and messages folded into them, for the count), and never the reason, lease or send-after
// columns.
import { INBOX_FOLDED_REASON, INBOX_READ_LIMIT, INBOX_STATES, type InboxItem } from "@4core/core/inbox";
import { unwrap, type Db } from "./client";
import { listChats } from "./chats";
import { listGroups } from "./groups";
import { listBlocked, listSquadPeople } from "./squad";

export type Inbox = {
  items: InboxItem[];
  /** Members they have blocked. */
  blocked: string[];
  /** First names of friends and requests, by id. */
  names: Record<string, string>;
  /** Group names, for groups they are in or invited to. */
  groups: Record<string, string>;
  /** Groups they are in now, chats they are in now and friends now; null when that list could not be read. */
  myGroups: string[] | null;
  chats: string[] | null;
  friends: string[] | null;
  /** Group chats they are in: chat id to group id, so a group's messages are worded as the group's. */
  chatGroups: Record<string, string>;
};

/**
 * The sent items, newest first, and the messages the sender folded into them (marked `folded`, only ever counted on
 * their chat's row): the member's own rows only, test-run rows left out. The reason is filtered on, never read.
 */
export async function listInboxItems(db: Db, limit = INBOX_READ_LIMIT): Promise<InboxItem[]> {
  const sent = INBOX_STATES.map((s) => `state.eq.${s}`).join(",");
  const rows = unwrap(
    await db.from("notification_queue")
      .select("id, kind, payload, created_at, decided_at, state")
      .or(`${sent},and(state.eq.dropped,reason.eq.${INBOX_FOLDED_REASON},kind.eq.message)`)
      .eq("local_test", false)
      .order("created_at", { ascending: false })
      .limit(limit),
  );
  return rows.map((r) => ({
    id: r.id, kind: r.kind,
    payload: r.payload && typeof r.payload === "object" && !Array.isArray(r.payload) ? (r.payload as Record<string, unknown>) : {},
    createdAt: r.created_at, sentAt: r.decided_at,
    ...(INBOX_STATES.includes(r.state) ? {} : { folded: true }),
  }));
}

const settled = <T>(r: PromiseSettledResult<T>): T | null => (r.status === "fulfilled" ? r.value : null);

/**
 * Everything the inbox shows. The items and the blocked list must both load: without the blocked list a row from
 * someone blocked could show, so that is an error, not an empty list. Names, groups and chats are looked up only when
 * a row needs them, and a lookup that fails leaves the row with the push's no-name words.
 */
export async function getInbox(db: Db, limit = INBOX_READ_LIMIT): Promise<Inbox> {
  const [items, blocked] = await Promise.all([listInboxItems(db, limit), listBlocked(db)]);
  const needs = (key: string) => items.some((i) => typeof i.payload[key] === "string");
  const [people, groups, chats] = await Promise.allSettled([
    needs("from") ? listSquadPeople(db) : Promise.resolve([]),
    // A group chat's message names the group, so a chat needs the groups too.
    needs("group") || needs("chat") ? listGroups(db) : Promise.resolve([]),
    needs("chat") ? listChats(db) : Promise.resolve([]),
  ]);
  const p = settled(people);
  const g = settled(groups);
  const c = settled(chats);
  return {
    items,
    blocked: blocked.map((b) => b.id),
    names: Object.fromEntries((p ?? []).filter((x) => x.firstName).map((x) => [x.id, x.firstName])),
    groups: Object.fromEntries((g ?? []).map((x) => [x.id, x.name])),
    myGroups: g ? g.filter((x) => x.role !== "invited").map((x) => x.id) : null,
    chats: c ? c.map((x) => x.id) : null,
    friends: p ? p.filter((x) => x.relation === "friend").map((x) => x.id) : null,
    chatGroups: Object.fromEntries((c ?? []).flatMap((x) => (x.kind === "group" && x.groupId ? [[x.id, x.groupId]] : []))),
  };
}
