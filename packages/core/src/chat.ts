import { t } from "./i18n.ts";
export type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: string;
  readBy: string[];
  reactions: Record<string, string[]>;
};

export type ChatThread = {
  id: string;
  kind: "direct" | "group";
  title: string;
  initials: string;
  participantIds: string[];
  messages: ChatMessage[];
};

export type ChatModerationResult =
  | { ok: true; text: string; masked: boolean }
  | { ok: false; reason: string };

const MILD_SWEARS = /\b(damn|bloody|crap|piss|arse)\b/gi;
const BLOCKED = [
  /\b(kill yourself|kys|i(?:'ll| will) (?:kill|hurt) you|threaten you)\b/i,
  /\b(loser|ugly cow|stupid idiot|worthless|fat freak)\b/i,
  /\b(sex|nudes|naked pics|send nudes|rape)\b/i,
  /\b(nigger|faggot|retard)\b/i,
];
const CONTACT = [
  /(?:https?:\/\/|www\.)\S+/i,
  /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i,
  /@[a-z0-9_]{3,}/i,
  /(?:\+?\d[\s()-]*){7,}/i,
];

export function moderateChatMessage(raw: string, age: number): ChatModerationResult {
  const text = raw.trim().replace(/\s+/g, " ");
  if (!text) return { ok: false, reason: t("squad:chat.writeAMessageFirst") };
  if (BLOCKED.some((pattern) => pattern.test(text))) {
    return { ok: false, reason: t("squad:chat.thatMessageWasnTSent") };
  }
  if (age < 18 && CONTACT.some((pattern) => pattern.test(text))) {
    return { ok: false, reason: t("squad:chat.under18sCanTShare") };
  }
  const maskedText = text.replace(MILD_SWEARS, (word) => `${word[0]}${"*".repeat(Math.max(1, word.length - 1))}`);
  return { ok: true, text: maskedText, masked: maskedText !== text };
}

export function chatUnreadCount(thread: ChatThread, userId = "self"): number {
  return thread.messages.filter((message) => message.senderId !== userId && !message.readBy.includes(userId)).length;
}

export function totalChatUnread(threads: ChatThread[], userId = "self"): number {
  return threads.reduce((sum, thread) => sum + chatUnreadCount(thread, userId), 0);
}

export function filterBlockedChats(threads: ChatThread[], blockedIds: string[]): ChatThread[] {
  return threads
    .filter((thread) => thread.kind === "group" || !thread.participantIds.some((id) => blockedIds.includes(id)))
    .map((thread) => ({ ...thread, messages: thread.messages.filter((message) => !blockedIds.includes(message.senderId)) }));
}

export function canUseMessaging(age: number, enabled: boolean): boolean {
  return age >= 16 && enabled;
}

export function markThreadRead(thread: ChatThread, userId = "self"): ChatThread {
  return {
    ...thread,
    messages: thread.messages.map((message) =>
      message.readBy.includes(userId) ? message : { ...message, readBy: [...message.readBy, userId] },
    ),
  };
}

export function toggleMessageReaction(thread: ChatThread, messageId: string, reaction: string, userId = "self"): ChatThread {
  return {
    ...thread,
    messages: thread.messages.map((message) => {
      if (message.id !== messageId) return message;
      const current = message.reactions[reaction] ?? [];
      const next = current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId];
      return { ...message, reactions: { ...message.reactions, [reaction]: next } };
    }),
  };
}

export function quickChatText(kind: "nudge" | "core" | "pr" | "train", name: string): string {
  const first = name.split(" ")[0] || "there";
  if (kind === "nudge") return t("squad:chat.nudgeYourSessionIsWaiting", { first });
  if (kind === "core") return t("squad:chat.niceWorkClosingACore");
  if (kind === "pr") return t("squad:chat.newPbStrongWork");
  return t("squad:chat.trainTogetherICanMake");
}

function message(
  id: string,
  senderId: string,
  senderName: string,
  text: string,
  sentAt: string,
  readBy: string[] = ["self"],
): ChatMessage {
  return { id, senderId, senderName, text, sentAt, readBy, reactions: {} };
}

export function seedDemoChats(nowMs = Date.now()): ChatThread[] {
  const ago = (minutes: number) => new Date(nowMs - minutes * 60_000).toISOString();
  return [
    {
      id: "chat-sam",
      kind: "direct",
      title: t("squad:chat.samTaylor"),
      initials: "ST",
      participantIds: ["self", "fr-sam"],
      messages: [
        message("sam-1", "fr-sam", "Sam", t("squad:chat.legsTomorrowAt1800"), ago(95)),
        message("sam-2", "self", "You", t("squad:chat.yesEasyWarmUpFirst"), ago(90), ["self", "fr-sam"]),
        message("sam-3", "fr-sam", "Sam", t("squad:chat.soundBringYourLiftingShoes"), ago(8), []),
      ],
    },
    {
      id: "chat-jas",
      kind: "direct",
      title: t("squad:chat.jasPatel"),
      initials: "JP",
      participantIds: ["self", "fr-jas"],
      messages: [
        message("jas-1", "self", "You", t("squad:chat.your5kTimeWasRapid"), ago(1400), ["self", "fr-jas"]),
        message("jas-2", "fr-jas", "Jas", t("squad:chat.cheersNextTargetIsUnder"), ago(1380), ["self", "fr-jas"]),
      ],
    },
    {
      id: "chat-maya",
      kind: "direct",
      title: t("squad:chat.mayaLin"),
      initials: "ML",
      participantIds: ["self", "fr-maya"],
      messages: [
        message("maya-1", "fr-maya", "Maya", t("squad:chat.closedHydrationBeforeLunchFor"), ago(320), ["self"]),
        message("maya-2", "self", "You", t("squad:chat.earlyStartWins"), ago(310), ["self", "fr-maya"]),
      ],
    },
    {
      id: "chat-leg-day",
      kind: "group",
      title: t("squad:chat.legDayLegends"),
      initials: "LD",
      participantIds: ["self", "fr-sam", "fr-jas", "fr-maya"],
      messages: [
        message("leg-1", "fr-jas", "Jas", t("squad:chat.saturdaySessionIsOnWho"), ago(240)),
        message("leg-2", "fr-maya", "Maya", t("squad:chat.meSquatsFirstCoffeeAfter"), ago(230)),
        message("leg-3", "self", "You", t("squad:chat.iAmInFor10"), ago(220), ["self", "fr-sam", "fr-jas", "fr-maya"]),
        message("leg-4", "fr-sam", "Sam", t("squad:chat.n1000WorksIWill"), ago(12), []),
      ],
    },
  ];
}
