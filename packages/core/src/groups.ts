// Squad groups: size, names, colours, invite codes, who owns a group after someone leaves, and the leaderboard. Pure.
// Members of a group see each other's first name, level, streak and weekly XP, and nothing more.
// The database keeps the same rules (supabase/migrations/20261219100000_groups.sql); tests/groups.test.mjs checks both.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t } from "./i18n.ts";
import { sharedPlaces, type Place } from "./league-week.ts";
import { AVATAR_COLOURS } from "./squad.ts";

export const GROUP_MAX = 20;
export const GROUP_NAME_MAX = 40;
export const GROUP_DESCRIPTION_MAX = 200;
/** Groups a member can be in at once. */
export const GROUPS_PER_MEMBER = 10;
/** Groups a member can make in a day. */
export const GROUPS_A_DAY = 3;

/** "12 of 20". */
export const groupSize = (members: number) => t("squad:groups.of", { members, GROUP_MAX });
export const groupFull = (members: number) => members >= GROUP_MAX;

/** A group's colour: one of the avatar colours, each dark enough for white text in both themes. */
export type GroupColour = (typeof AVATAR_COLOURS)[number];
export const GROUP_COLOURS: ReadonlyArray<{ hex: GroupColour; label: string }> = [
  { hex: "#5802ae", get label() { return t("squad:groups.purple"); } },
  { hex: "#006699", get label() { return t("squad:groups.blue"); } },
  { hex: "#0f766e", get label() { return t("squad:groups.teal"); } },
  { hex: "#b84400", get label() { return t("squad:groups.orange"); } },
  { hex: "#a3195b", get label() { return t("squad:groups.pink"); } },
  { hex: "#3d4fb8", get label() { return t("squad:groups.indigo"); } },
  { hex: "#3f7a1f", get label() { return t("squad:groups.green"); } },
  { hex: "#8a5a00", get label() { return t("squad:groups.amber"); } },
];
export const DEFAULT_GROUP_COLOUR: GroupColour = "#5802ae";
export const isGroupColour = (x: unknown): x is GroupColour => GROUP_COLOURS.some((c) => c.hex === x);

/** A name or description as typed: spaces tidied, line breaks only in a description. Null when the name is empty. */
export function tidyGroupName(raw: string): string | null {
  const name = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
  return name ? name.slice(0, GROUP_NAME_MAX) : null;
}
export function tidyGroupDescription(raw: string): string {
  return raw.normalize("NFKC").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, GROUP_DESCRIPTION_MAX);
}

// ---------------------------------------------------------------- Invites

const CODE = /^[A-HJ-NP-Z2-9]{8}$/;
/** A group's invite code as typed or pasted, or the link it came in. Null when it is neither. */
export function parseGroupCode(raw: string): string | null {
  const last = /\/group\/([A-Za-z0-9-]+)/.exec(raw)?.[1] ?? raw;
  const code = last.replace(/[\s-]/g, "").toUpperCase();
  return CODE.test(code) ? code : null;
}
export const groupLink = (code: string) => `https://app.4corefuel.com/group/${code}`;
export const groupInviteMessage = (name: string, code: string) =>
  t("squad:groups.joinMyGroupOn4core", { name, groupLink: groupLink(code), code: code.slice(0, 4), code2: code.slice(4) });

// ---------------------------------------------------------------- Members

export type GroupMember = { userId: string; joinedAt: number };

/**
 * Who owns the group once a member leaves: the owner stays unless it was them, then the longest-standing member
 * takes over. Null when nobody is left, and the group goes.
 */
export function ownerAfterLeaving(members: readonly GroupMember[], owner: string, leaving: string): string | null {
  const left = members.filter((m) => m.userId !== leaving);
  if (!left.length) return null;
  if (owner !== leaving && left.some((m) => m.userId === owner)) return owner;
  return [...left].sort((a, b) => a.joinedAt - b.joinedAt || (a.userId < b.userId ? -1 : 1))[0]!.userId;
}

/** What a member may do in a group. */
export function groupPowers(role: "owner" | "member") {
  const owner = role === "owner";
  return { rename: owner, removeMembers: owner, shareLink: true, invite: true, leave: true };
}

// ---------------------------------------------------------------- Leaderboard

export type GroupRow = { userId: string; firstName: string; weeklyXp: number; isLeader?: boolean };

/** Members by weekly XP, best first, with shared places for a tie. */
export function groupTable<T extends GroupRow>(rows: readonly T[]): Array<T & Place> {
  const sorted = [...rows].sort((a, b) => b.weeklyXp - a.weeklyXp || a.firstName.localeCompare(b.firstName) || (a.userId < b.userId ? -1 : 1));
  const places = sharedPlaces(sorted.map((r) => r.weeklyXp));
  return sorted.map((r, i) => ({ ...r, ...places[i]! }));
}

/** The words under a group's name. */
export function groupSummary(members: number, leader: string | null): string {
  return leader ? t("squad:groups.groupLeader", { groupSize: groupSize(members), leader }) : groupSize(members);
}
