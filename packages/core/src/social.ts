import { t as tx } from "./i18n.ts";
import { moderateChatMessage } from "./chat";
import type { WorkoutPost, FeedVisibility } from "./feed";
import { groupLeaderWindow, previousLeaderWindow, type GroupXp, type GroupLeaderAward } from "./game";
import type { PrivacySettings } from "./game";

export type ReactionKey = "highFive" | "fire" | "flex";

export type SocialPerson = {
  id: string;
  name: string;
  handle: string;
  initials: string;
  level: number;
  title: string;
  streak: number;
  weeklyXp: number;
  badges: string[];
  recentWorkouts: string[];
  recentPrs: string[];
  mutualCrews: string[];
  activeToday: boolean;
  privacy: PrivacySettings;
};

export type FriendRequest = {
  id: string;
  direction: "incoming" | "outgoing";
  person: SocialPerson;
  createdAt: string;
};

export type FeedItemKind =
  | "workout"
  | "pr"
  | "streak"
  | "level"
  | "badge"
  | "perfect_day"
  | "train_together";

export type FeedItem = {
  id: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  kind: FeedItemKind;
  headline: string;
  detail: string;
  createdAt: string;
  reactions: Record<ReactionKey, number>;
  userReactions: ReactionKey[];
};

export type ChallengeType = "duel" | "goal" | "streak_together";

export type Challenge = {
  id: string;
  type: ChallengeType;
  title: string;
  opponentIds: string[];
  opponentNames: string[];
  lengthDays: number;
  status: "pending" | "live" | "finished";
  startDate: string;
  endDate: string;
  myProgress: number;
  opponentProgress: number;
  target?: number;
  unit: "XP" | "sessions" | "days";
  winnerId?: "self" | string | "tie";
};

export type TrainTogetherSession = {
  id: string;
  friendId: string;
  friendName: string;
  sessionId: string;
  sessionTitle: string;
  mode: "in_person" | "remote";
  status: "invited" | "active" | "completed";
  userDone: boolean;
  friendDone: boolean;
  createdAt: string;
};

export type CrewMember = {
  joinedAt?: number;
  id: string;
  name: string;
  initials: string;
  weeklyXp: number;
  activeToday: boolean;
  isUser?: boolean;
};

export type Crew = {
  description?: string;
  iconColour?: "purple" | "black" | "grey";
  ownerId?: string;
  xpEvents?: GroupXp[];
  leader?: GroupLeaderAward;
  lastLeaderEnd?: number;
  id: string;
  name: string;
  inviteCode: string;
  maxMembers: number;
  partnerBadgeSlot: string | null;
  streakDays: number;
  members: CrewMember[];
};

export type DemoContact = {
  id: string;
  name: string;
  initials: string;
  phoneMask: string;
  on4Core: boolean;
  person?: SocialPerson;
};

export type SocialState = {
  handle: string;
  friends: SocialPerson[];
  requests: FriendRequest[];
  blockedIds: string[];
  reportedIds: string[];
  feed: FeedItem[];
  challenges: Challenge[];
  trainTogether: TrainTogetherSession[];
  crews: Crew[];
  gameSocialPushTimestamps: number[];
  reactionBatchTimestamps: number[];
};

export const SOCIAL_MIN_AGE = 16;

export function isSocialLocked(age: number): boolean {
  return age < SOCIAL_MIN_AGE;
}

export function canSendGameSocialPush(timestamps: number[], nowMs = Date.now()): boolean {
  const dayMs = 24 * 3_600_000;
  return timestamps.filter((t) => nowMs - t < dayMs).length < 1;
}

export function canSendReactionBatch(timestamps: number[], nowMs = Date.now()): boolean {
  const hourMs = 3_600_000;
  return timestamps.filter((t) => nowMs - t < hourMs).length < 1;
}

export function crewActiveCount(crew: Crew): number {
  return crew.members.filter((m) => m.activeToday).length;
}

export function crewStreakQualified(crew: Crew): boolean {
  if (crew.members.length === 0) return false;
  return crewActiveCount(crew) >= Math.ceil(crew.members.length / 2);
}

export function visibleFriends(friends: SocialPerson[], blockedIds: string[]): SocialPerson[] {
  return friends.filter((f) => !blockedIds.includes(f.id));
}

export function visibleFeedItems(
  feed: FeedItem[],
  friends: SocialPerson[],
  blockedIds: string[],
  userPrivacy: PrivacySettings,
): FeedItem[] {
  const byId = new Map(friends.map((f) => [f.id, f]));
  return feed.filter((item) => {
    if (blockedIds.includes(item.authorId)) return false;
    if (item.authorId === "self") {
      if (userPrivacy.visibility === "private") return false;
      if (item.kind === "workout" && !userPrivacy.shareWorkouts) return false;
      if (item.kind === "pr" && !userPrivacy.sharePrs) return false;
      if (item.kind === "streak" && !userPrivacy.shareStreak) return false;
      if (item.kind === "level" && !userPrivacy.shareLevel) return false;
      return true;
    }
    const author = byId.get(item.authorId);
    if (!author) return false;
    if (author.privacy.visibility === "private") return false;
    if (item.kind === "workout" && !author.privacy.shareWorkouts) return false;
    if (item.kind === "pr" && !author.privacy.sharePrs) return false;
    if (item.kind === "streak" && !author.privacy.shareStreak) return false;
    if (item.kind === "level" && !author.privacy.shareLevel) return false;
    return true;
  });
}

export function friendsLeaderboard(
  friends: SocialPerson[],
  blockedIds: string[],
  user: { name: string; initials: string; weeklyXp: number },
) {
  const list = [
    ...visibleFriends(friends, blockedIds).map((f) => ({
      id: f.id,
      name: f.name,
      initials: f.initials,
      weeklyXp: f.weeklyXp,
      isUser: false,
    })),
    { id: "self", name: tx("squad:social.you", { value: user.name.split(" ")[0] ?? tx("squad:social.youFallback") }), initials: user.initials, weeklyXp: user.weeklyXp, isUser: true },
  ];
  return list
    .sort((a, b) => b.weeklyXp - a.weeklyXp || a.name.localeCompare(b.name))
    .slice(0, 5)
    .map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export function blockPersonInState(state: SocialState, personId: string): SocialState {
  const blockedIds = state.blockedIds.includes(personId) ? state.blockedIds : [...state.blockedIds, personId];
  return {
    ...state,
    blockedIds,
    friends: state.friends.filter((f) => f.id !== personId),
    requests: state.requests.filter((r) => r.person.id !== personId),
    feed: state.feed.filter((item) => item.authorId !== personId),
    challenges: state.challenges.filter((c) => !c.opponentIds.includes(personId)),
    trainTogether: state.trainTogether.filter((t) => t.friendId !== personId),
  };
}

export function finishChallengeInState(
  state: SocialState,
  challengeId: string,
): { state: SocialState; finished: Challenge | null; xpBonus: number; won: boolean } {
  const target = state.challenges.find((c) => c.id === challengeId);
  if (!target || target.status === "finished") {
    return { state, finished: null, xpBonus: 0, won: false };
  }
  const won = target.myProgress >= target.opponentProgress;
  const winnerId =
    target.myProgress > target.opponentProgress
      ? "self"
      : target.myProgress < target.opponentProgress
        ? (target.opponentIds[0] ?? "opponent")
        : "tie";
  const finished: Challenge = {
    ...target,
    status: "finished",
    winnerId,
  };
  const xpBonus = winnerId === "self" ? 50 : 20;
  return {
    finished,
    xpBonus,
    won: winnerId === "self",
    state: {
      ...state,
      challenges: state.challenges.map((c) => (c.id === challengeId ? finished : c)),
    },
  };
}

const DEFAULT_PRIVACY: PrivacySettings = {
  visibility: "friends",
  leagues: true,
  shareWorkouts: true,
  sharePrs: true,
  shareStreak: true,
  shareLevel: true,
};

export const DEMO_DIRECTORY: SocialPerson[] = [
  {
    id: "dir-rory",
    get name() { return tx("squad:social.roryCampbell"); },
    handle: "@roryc",
    initials: "RC",
    level: 10,
    get title() { return tx("squad:social.contender"); },
    streak: 14,
    weeklyXp: 640,
    badges: ["consistency-7", "strength-first"],
    recentWorkouts: ["Lower A · 46 min"],
    recentPrs: ["Back squat 115 kg x 5"],
    mutualCrews: ["Cambridge Lifters"],
    activeToday: true,
    privacy: DEFAULT_PRIVACY,
  },
  {
    id: "dir-maya",
    get name() { return tx("squad:social.mayaLin"); },
    handle: "@mayalin",
    initials: "ML",
    level: 14,
    get title() { return tx("squad:social.contender"); },
    streak: 29,
    weeklyXp: 790,
    badges: ["consistency-7", "consistency-14", "fuel-perfect"],
    recentWorkouts: ["Upper A · 44 min"],
    recentPrs: ["Incline Press 52 kg x 8"],
    mutualCrews: [],
    activeToday: true,
    privacy: DEFAULT_PRIVACY,
  },
  {
    id: "dir-sam",
    get name() { return tx("squad:social.samTaylor"); },
    handle: "@samtaylor",
    initials: "ST",
    level: 8,
    get title() { return tx("squad:social.rookie"); },
    streak: 6,
    weeklyXp: 420,
    badges: ["strength-first"],
    recentWorkouts: ["Full Body · 40 min"],
    recentPrs: [],
    mutualCrews: [],
    activeToday: false,
    privacy: DEFAULT_PRIVACY,
  },
];

export const DEMO_CONTACTS: DemoContact[] = [
  { id: "ct-1", get name() { return tx("squad:social.roryCampbell"); }, initials: "RC", phoneMask: "07700 900142", on4Core: true, person: DEMO_DIRECTORY[0]! },
  { id: "ct-2", get name() { return tx("squad:social.mayaLin"); }, initials: "ML", phoneMask: "07700 900288", on4Core: true, person: DEMO_DIRECTORY[1]! },
  { id: "ct-3", get name() { return tx("squad:social.danHughes"); }, initials: "DH", phoneMask: "07700 900419", on4Core: false },
  { id: "ct-4", get name() { return tx("squad:social.sophieClarke"); }, initials: "SC", phoneMask: "07700 900571", on4Core: false },
];

export function seedJakeSocialState(nowMs = Date.now()): SocialState {
  const friends: SocialPerson[] = [
    {
      id: "fr-callum",
      name: tx("squad:social.callumReid"),
      handle: "@callumr",
      initials: "CR",
      level: 13,
      title: tx("squad:social.contender"),
      streak: 19,
      weeklyXp: 890,
      badges: ["consistency-7", "consistency-14", "strength-first", "strength-10", "strength-pr"],
      recentWorkouts: [tx("squad:social.upperB48Min"), tx("squad:social.lowerA52Min")],
      recentPrs: [tx("squad:social.benchPress95KgX")],
      mutualCrews: [tx("squad:social.cambridgeLifters")],
      activeToday: true,
      privacy: DEFAULT_PRIVACY,
    },
    {
      id: "fr-priya",
      name: tx("squad:social.priyaShah"),
      handle: "@priyas",
      initials: "PS",
      level: 15,
      title: tx("squad:social.contender"),
      streak: 34,
      weeklyXp: 960,
      badges: ["consistency-7", "consistency-30", "fuel-perfect", "strength-pr", "social-crew"],
      recentWorkouts: [tx("squad:social.lowerB50Min")],
      recentPrs: [tx("squad:social.romanianDeadlift90KgX")],
      mutualCrews: [tx("squad:social.cambridgeLifters")],
      activeToday: true,
      privacy: DEFAULT_PRIVACY,
    },
    {
      id: "fr-theo",
      name: tx("squad:social.theoBrooks"),
      handle: "@theob",
      initials: "TB",
      level: 9,
      title: tx("squad:social.rookie"),
      streak: 11,
      weeklyXp: 610,
      badges: ["consistency-7", "strength-first"],
      recentWorkouts: [tx("squad:social.push42Min")],
      recentPrs: [tx("squad:social.overheadPress55KgX")],
      mutualCrews: [tx("squad:social.cambridgeLifters")],
      activeToday: false,
      privacy: DEFAULT_PRIVACY,
    },
    {
      id: "fr-hannah",
      name: tx("squad:social.hannahPatel"),
      handle: "@hannahp",
      initials: "HP",
      level: 12,
      title: tx("squad:social.contender"),
      streak: 21,
      weeklyXp: 780,
      badges: ["consistency-7", "consistency-14", "fuel-protein-7"],
      recentWorkouts: [tx("squad:social.upperA45Min")],
      recentPrs: [tx("squad:social.weightedPullUp10Kg")],
      mutualCrews: [tx("squad:social.cambridgeLifters")],
      activeToday: true,
      privacy: DEFAULT_PRIVACY,
    },
    {
      id: "fr-owen",
      name: tx("squad:social.owenDavies"),
      handle: "@owend",
      initials: "OD",
      level: 11,
      title: tx("squad:social.contender"),
      streak: 16,
      weeklyXp: 720,
      badges: ["consistency-7", "strength-10"],
      recentWorkouts: [tx("squad:social.legs54Min")],
      recentPrs: [tx("squad:social.frontSquat85KgX")],
      mutualCrews: [],
      activeToday: true,
      privacy: DEFAULT_PRIVACY,
    },
    {
      id: "fr-nadia",
      name: tx("squad:social.nadiaKhan"),
      handle: "@nadiak",
      initials: "NK",
      level: 10,
      title: tx("squad:social.contender"),
      streak: 8,
      weeklyXp: 540,
      badges: ["consistency-7", "explorer-wearable"],
      recentWorkouts: [tx("squad:social.upperB40Min")],
      recentPrs: [],
      mutualCrews: [tx("squad:social.cambridgeLifters")],
      activeToday: false,
      privacy: DEFAULT_PRIVACY,
    },
  ];

  for (const [id, name, initials] of [['fr-sam',tx("squad:social.samTaylor"),'ST'],['fr-jas',tx("squad:social.jasPatel"),'JP'],['fr-maya',tx("squad:social.mayaLin"),'ML']]) {
    if (id && name && initials && !friends.some(f=>f.id===id)) friends.push({id,name,initials,handle:`@${name.toLowerCase().replace(/ /g,'')}`,level:12,title:tx("squad:social.contender"),streak:12,weeklyXp:820,badges:['strength-first'],recentWorkouts:[tx("squad:social.easyRun32Min")],recentPrs:[],mutualCrews:[tx("squad:social.legDayLegends")],activeToday:true,privacy:DEFAULT_PRIVACY});
  }
  const incoming: FriendRequest = {
    id: "req-kieran",
    direction: "incoming",
    createdAt: new Date(nowMs - 3 * 3_600_000).toISOString(),
    person: {
      id: "fr-kieran",
      name: tx("squad:social.kieranBell"),
      handle: "@kieranb",
      initials: "KB",
      level: 11,
      title: tx("squad:social.contender"),
      streak: 12,
      weeklyXp: 670,
      badges: ["consistency-7", "strength-first"],
      recentWorkouts: [tx("squad:social.upperA45Min")],
      recentPrs: [tx("squad:social.deadlift150KgX3")],
      mutualCrews: [tx("squad:social.cambridgeLifters")],
      activeToday: true,
      privacy: DEFAULT_PRIVACY,
    },
  };

  const feed: FeedItem[] = [
    {
      id: "feed-1",
      authorId: "fr-priya",
      authorName: tx("squad:social.priyaShah"),
      authorInitials: "PS",
      kind: "pr",
      headline: tx("squad:social.setANewRomanianDeadlift"),
      detail: tx("squad:social.n90KgX8Lower"),
      createdAt: new Date(nowMs - 45 * 60_000).toISOString(),
      reactions: { highFive: 4, fire: 6, flex: 3 },
      userReactions: [],
    },
    {
      id: "feed-2",
      authorId: "fr-callum",
      authorName: tx("squad:social.callumReid"),
      authorInitials: "CR",
      kind: "workout",
      headline: tx("squad:social.finishedUpperB"),
      detail: tx("squad:social.n48Min8420Kg"),
      createdAt: new Date(nowMs - 2 * 3_600_000).toISOString(),
      reactions: { highFive: 3, fire: 2, flex: 1 },
      userReactions: ["highFive"],
    },
    {
      id: "feed-3",
      authorId: "fr-hannah",
      authorName: tx("squad:social.hannahPatel"),
      authorInitials: "HP",
      kind: "perfect_day",
      headline: tx("squad:social.closedAll4Cores"),
      detail: tx("squad:social.perfectDay21DayStreak"),
      createdAt: new Date(nowMs - 5 * 3_600_000).toISOString(),
      reactions: { highFive: 5, fire: 4, flex: 2 },
      userReactions: [],
    },
    {
      id: "feed-4",
      authorId: "fr-owen",
      authorName: tx("squad:social.owenDavies"),
      authorInitials: "OD",
      kind: "level",
      headline: tx("squad:social.reachedLevel11"),
      detail: tx("squad:social.contender"),
      createdAt: new Date(nowMs - 9 * 3_600_000).toISOString(),
      reactions: { highFive: 2, fire: 1, flex: 1 },
      userReactions: [],
    },
  ];

  const today = new Date(nowMs).toISOString().slice(0, 10);
  const nextWeek = new Date(nowMs + 4 * 86_400_000).toISOString().slice(0, 10);

  const challenges: Challenge[] = [
    {
      id: "ch-live-duel",
      type: "duel",
      title: tx("squad:social.n1v1XpDuelWithCallum"),
      opponentIds: ["fr-callum"],
      opponentNames: [tx("squad:social.callumReid")],
      lengthDays: 7,
      status: "live",
      startDate: today,
      endDate: nextWeek,
      myProgress: 840,
      opponentProgress: 790,
      unit: "XP",
    },
    {
      id: "ch-hist-1",
      type: "streak_together",
      title: tx("squad:social.n7DayStreakWithPriya"),
      opponentIds: ["fr-priya"],
      opponentNames: [tx("squad:social.priyaShah")],
      lengthDays: 7,
      status: "finished",
      startDate: "2026-11-16",
      endDate: "2026-11-23",
      myProgress: 7,
      opponentProgress: 7,
      target: 7,
      unit: "days",
      winnerId: "self",
    },
  ];


  return {
    handle: "@jakemorgan",
    friends,
    requests: [incoming],
    blockedIds: [],
    reportedIds: [],
    feed,
    challenges,
    trainTogether: [],
    crews: seedDemoGroups(nowMs),
    gameSocialPushTimestamps: [],
    reactionBatchTimestamps: [],
  };
}

export function freshSocialState(handle = "@alex"): SocialState {
  return {
    handle,
    friends: [],
    requests: [],
    blockedIds: [],
    reportedIds: [],
    feed: [],
    challenges: [],
    trainTogether: [],
    crews: [],
    gameSocialPushTimestamps: [],
    reactionBatchTimestamps: [],
  };
}

export const GROUP_CAP = 20;
export function joinGroup(group: Crew, member: CrewMember, now: number): { ok: boolean; group: Crew; reason?: string } {
  if (group.members.some((m) => m.id === member.id)) return { ok: false, group, reason: tx("squad:social.youAreAlreadyInThis") };
  if (group.members.length >= GROUP_CAP) return { ok: false, group, reason: tx("squad:social.thisGroupIsFull") };
  return { ok: true, group: { ...group, maxMembers: GROUP_CAP, members: [...group.members, { ...member, joinedAt: now }] } };
}
export function leaveGroup(group: Crew, memberId: string): Crew | null {
  const members = group.members.filter((m) => m.id !== memberId);
  if (!members.length) return null;
  const oldest = [...members].sort((a,b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0))[0];
  return { ...group, members, ownerId: group.ownerId === memberId || !members.some((m) => m.id === group.ownerId) ? oldest?.id ?? "" : group.ownerId ?? oldest?.id ?? "" };
}
export function createGroup(input: { id: string; name: string; description: string; iconColour: "purple" | "black" | "grey" }, owner: CrewMember, now: number): Crew {
  return { ...input, name: input.name.trim().slice(0,40), description: input.description.trim().slice(0,120), inviteCode: input.id.toUpperCase(), maxMembers: GROUP_CAP, partnerBadgeSlot: null, streakDays: 0, ownerId: owner.id, members: [{ ...owner, joinedAt: now }], xpEvents: [], lastLeaderEnd: groupLeaderWindow(now).start };
}
export function seedDemoGroups(now = Date.now()): Crew[] {
  const window = previousLeaderWindow(now);
  const current = groupLeaderWindow(now);
  const people: CrewMember[] = [
    { id: "self", name: tx("squad:social.jake"), initials: "JM", weeklyXp: 840, activeToday: true, isUser: true },
    { id: "fr-sam", name: tx("squad:social.sam"), initials: "ST", weeklyXp: 820, activeToday: true },
    { id: "fr-jas", name: tx("squad:social.jas"), initials: "JP", weeklyXp: 540, activeToday: true },
    { id: "fr-maya", name: tx("squad:social.maya"), initials: "ML", weeklyXp: 710, activeToday: true },
    { id: "fr-priya", name: tx("squad:social.priya"), initials: "PS", weeklyXp: 960, activeToday: true },
    { id: "fr-callum", name: tx("squad:social.callum"), initials: "CR", weeklyXp: 890, activeToday: true },
    { id: "fr-hannah", name: tx("squad:social.hannah"), initials: "HP", weeklyXp: 780, activeToday: false },
    { id: "fr-owen", name: tx("squad:social.owen"), initials: "OD", weeklyXp: 720, activeToday: true },
  ].map((m,i) => ({ ...m, joinedAt: window.start - (10-i) * 86_400_000 }));
  return [{ id: "crew-leg-day-legends", name: tx("squad:social.legDayLegends"), inviteCode: "sam", description: tx("squad:social.strongSessionsGoodCompany"), iconColour: "purple", ownerId: "self", maxMembers: 20, partnerBadgeSlot: null, streakDays: 14, members: people, lastLeaderEnd: window.end,
    leader: { ...window, id: `leader-leg-${window.end}`, groupId: "crew-leg-day-legends", groupName: tx("squad:social.legDayLegends"), memberId: "self", name: tx("squad:social.jake"), xp: 420, seen: false, inviteCode: "jake" },
    xpEvents: people.flatMap((m,i) => [{ memberId: m.id, xp: i === 0 ? 420 : 340 - i * 20, at: window.start + 3_600_000 + i * 60_000 }, ...(m.id === "self" ? [] : [{ memberId: m.id, xp: 40 + i * 10, at: current.start + 1 }])]) },
    { id: "group-sunday-run", name: tx("squad:social.sundayRunClub"), inviteCode: "sunday", description: tx("squad:social.aFriendlySunday5k"), iconColour: "grey", ownerId: "fr-sam", maxMembers: 20, partnerBadgeSlot: null, streakDays: 6, members: people.slice(0,5), xpEvents: [], lastLeaderEnd: window.end }];
}

/** Local-demo invite snapshots carry only the public group fields, never food or body data. */
export function groupInviteToken(group: Crew): string {
  return JSON.stringify({ id: group.id, name: group.name, description: group.description ?? "", iconColour: group.iconColour ?? "purple", inviteCode: group.inviteCode, ownerId: group.ownerId ?? "", members: group.members.map((m) => ({ id: m.id === "self" ? "fr-jake" : m.id, name: m.name, initials: m.initials, weeklyXp: m.weeklyXp, activeToday: m.activeToday, joinedAt: m.joinedAt ?? 0 })) });
}
export function groupFromInviteToken(token: string): Crew | null {
  try {
    const data = JSON.parse(token) as Record<string, unknown>;
    if (typeof data["id"] !== "string" || typeof data["name"] !== "string" || typeof data["inviteCode"] !== "string" || !Array.isArray(data["members"]) || data["members"].length > GROUP_CAP) return null;
    const members: CrewMember[] = [];
    for (const raw of data["members"] as Array<Record<string, unknown>>) {
      if (!raw || typeof raw["id"] !== "string" || typeof raw["name"] !== "string" || typeof raw["initials"] !== "string") return null;
      members.push({ id: raw["id"].slice(0,80), name: raw["name"].slice(0,40), initials: raw["initials"].slice(0,3), weeklyXp: typeof raw["weeklyXp"] === "number" && Number.isFinite(raw["weeklyXp"]) ? Math.max(0,raw["weeklyXp"]) : 0, activeToday: raw["activeToday"] === true, joinedAt: typeof raw["joinedAt"] === "number" && Number.isFinite(raw["joinedAt"]) ? raw["joinedAt"] : 0 });
    }
    return { id: data["id"].slice(0,80), name: data["name"].slice(0,40), description: typeof data["description"] === "string" ? data["description"].slice(0,120) : "", iconColour: data["iconColour"] === "grey" ? "grey" : data["iconColour"] === "black" ? "black" : "purple", inviteCode: data["inviteCode"].slice(0,80), ownerId: data["ownerId"] === "self" ? "fr-jake" : typeof data["ownerId"] === "string" ? data["ownerId"] : members[0]?.id ?? "", maxMembers: GROUP_CAP, partnerBadgeSlot: null, streakDays: 0, members, xpEvents: [], lastLeaderEnd: groupLeaderWindow(Date.now()).start };
  } catch { return null; }
}

export function visibleWorkoutPosts(posts:WorkoutPost[],args:{age:number;friendIds:string[];groupIds:string[];blockedIds:string[];hiddenIds:string[]}):WorkoutPost[]{
 return posts.filter(p=>{if(args.blockedIds.includes(p.authorId)||args.hiddenIds.includes(p.id))return false;if(p.authorId==='self')return true;if(p.visibility==='private')return false;const friend=args.friendIds.includes(p.authorId);if(args.age<16)return friend&&p.visibility==='friends';return p.visibility==='friends'?friend:p.groupIds.some(id=>args.groupIds.includes(id));}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export function validateWorkoutPost(age:number,photos:Array<{checked:boolean}>,visibility:FeedVisibility){if(photos.length>4)return {ok:false,reason:tx("squad:social.chooseUpTo4Photos")};if(age<16&&photos.length)return {ok:false,reason:tx("squad:social.photosUnlockAt16")};if(age<16&&visibility==='groups')return {ok:false,reason:tx("squad:social.groupsUnlockAt16")};if(photos.some(p=>p.checked!==true))return {ok:false,reason:tx("squad:social.everyPhotoNeedsToPass")};return {ok:true,reason:''};}
export function moderateFeedComment(text:string,age:number){if(age<16)return {ok:false as const,reason:tx("squad:social.commentsUnlockAt16")};return moderateChatMessage(text.slice(0,500),age);}
