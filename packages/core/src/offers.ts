import { t } from "./i18n.ts";
import { nextReward, todayKey, type Dob } from "./data";
import type { WorkoutEntry } from "./programmes";
import type { LogEntry } from "./log";

export type OfferType = "discount" | "bundle" | "drop" | "double-points" | "partner" | "foundation";

export type OfferAudience = {
  minAge?: number;
  requiresMarketingForPush?: boolean;
  stimRelevant?: boolean;
  caffeineRelevant?: boolean;
  promotional?: boolean;
};

export type Offer = {
  id: string;
  title: string;
  body: string;
  type: OfferType;
  code?: string;
  value: string;
  expiresAt: string;
  audience: OfferAudience;
  priority: number;
  cta: string;
  reason: string;
  genericReason: string;
  status: "active" | "redeemed" | "expired";
  route?: string;
};

export type OfferContext = {
  points: number;
  foundersClaimed: number;
  scans: number;
  log: LogEntry[];
  workoutLog: WorkoutEntry[];
  age: number;
  dob: Dob | null;
  marketingConsent: boolean;
  redeemedIds: string[];
};

function hoursFromNowIso(hours: number): string {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

function daysSinceLastScan(log: LogEntry[]): number {
  const canEntries = log.filter((l) => l.kind === "4core");
  if (canEntries.length === 0) return 99;
  const latest = canEntries.map((l) => l.date).sort().pop();
  if (!latest) return 99;
  const diff = (new Date(todayKey()).getTime() - new Date(latest).getTime()) / 86_400_000;
  return Math.max(0, Math.floor(diff));
}

function sessionsThisWeek(workouts: WorkoutEntry[]): number {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  const cutKey = cutoff.toISOString().slice(0, 10);
  return workouts.filter((w) => w.date >= cutKey).length;
}

/** Hard regulatory and consent rules for offers */
export function isOfferAllowedInApp(offer: Offer, age: number): boolean {
  if (age < 16 && offer.audience.stimRelevant) return false;
  if (age < 18 && offer.audience.caffeineRelevant && offer.audience.promotional) return false;
  if (offer.audience.minAge && age < offer.audience.minAge) return false;
  return true;
}

export function isOfferAllowedAsPush(offer: Offer, age: number, marketingConsent: boolean): boolean {
  if (!isOfferAllowedInApp(offer, age)) return false;
  if (offer.audience.promotional && !marketingConsent) return false;
  return true;
}

export function getTargetedOffers(ctx: OfferContext): Offer[] {
  const next = nextReward(ctx.points, ctx.foundersClaimed);
  const gapDays = daysSinceLastScan(ctx.log);
  const weekSessions = sessionsThisWeek(ctx.workoutLog);
  const nextName =
    next.kind === "founders"
      ? t("common:offers.theFoundersPackage")
      : next.kind === "raffle"
        ? t("common:offers.aRaffleEntry")
        : next.kind === "sixpack"
          ? "a 6-pack"
          : t("common:offers.aFreeCan");

  const raw: Offer[] = [];

  // 1. Points tier: within 50 pts of a reward
  if (next.remaining <= 50) {
    raw.push({
      id: "offer-double-points",
      title: t("common:offers.doublePointsThisWeekend"),
      body: t("common:offers.every4coreCanYouScan", { nextName }),
      type: "double-points",
      value: t("common:offers.n2xPts"),
      expiresAt: hoursFromNowIso(42),
      audience: { minAge: 18, promotional: true, caffeineRelevant: true, stimRelevant: false, requiresMarketingForPush: true },
      priority: 100,
      cta: t("common:offers.scanACan"),
      reason: t("common:offers.becauseYouRePtsFrom", { remaining: next.remaining, nextName }),
      genericReason: t("common:offers.weekendMemberBonus"),
      status: ctx.redeemedIds.includes("offer-double-points") ? "redeemed" : "active",
      route: "/scan",
    });
  }

  // 2. New flavour/SKU launch drop
  raw.push({
    id: "offer-berry-drop",
    title: t("common:offers.theBerryOneLandsFriday"),
    body: t("common:offers.membersGet48HourEarly"),
    type: "drop",
    code: "BERRY48",
    value: t("common:offers.n48hEarly"),
    expiresAt: hoursFromNowIso(64),
    audience: { promotional: true, caffeineRelevant: false, stimRelevant: false, requiresMarketingForPush: true },
    priority: 92,
    cta: t("common:offers.copyEarlyAccessCode"),
    reason: t("common:offers.becauseYouReA4core"),
    genericReason: t("common:offers.memberEarlyAccess"),
    status: ctx.redeemedIds.includes("offer-berry-drop") ? "redeemed" : "active",
  });

  // 3. Training streak milestone (or near milestone)
  if (weekSessions >= 3) {
    raw.push({
      id: "offer-streak-can",
      title: t("common:offers.streakRewardFreeCanOn"),
      body: t("common:offers.addAnyNonStimCan"),
      type: "bundle",
      code: "STREAKCAN",
      value: t("common:offers.freeCan"),
      expiresAt: hoursFromNowIso(96),
      audience: { promotional: true, caffeineRelevant: false, stimRelevant: false, requiresMarketingForPush: true },
      priority: 88,
      cta: t("common:offers.copyRewardCode"),
      reason: t("common:offers.becauseYouLoggedSessionsThis", { weekSessions }),
      genericReason: t("common:offers.trainingMemberOffer"),
      status: ctx.redeemedIds.includes("offer-streak-can") ? "redeemed" : "active",
    });
  }

  // 4. Can stock estimate (no scan for 3+ days) or stock-up bundle
  raw.push({
    id: "offer-restock-12",
    title: gapDays >= 3 ? t("common:offers.runningLow15OffA") : t("common:offers.n15OffYourNext12"),
    body: t("common:offers.buildYourOwnMixOf"),
    type: "discount",
    code: "FUEL15",
    value: t("common:offers.n15Off"),
    expiresAt: hoursFromNowIso(72),
    audience: { minAge: 18, promotional: true, caffeineRelevant: true, stimRelevant: true, requiresMarketingForPush: true },
    priority: gapDays >= 3 ? 95 : 80,
    cta: t("common:offers.copy15Code"),
    reason: gapDays >= 3 ? t("common:offers.becauseItSBeenDays", { gapDays }) : t("common:offers.becauseYouReTraining4"),
    genericReason: t("common:offers.n12PackMemberDiscount"),
    status: ctx.redeemedIds.includes("offer-restock-12") ? "redeemed" : "active",
  });

  // 5. Partner offer: PureGym day pass
  raw.push({
    id: "offer-puregym",
    title: t("common:offers.freePuregymDayPass"),
    body: t("common:offers.trainAtAnyUkPuregym"),
    type: "partner",
    code: "4COREPG1",
    value: t("common:offers.freePass"),
    expiresAt: hoursFromNowIso(168),
    audience: { promotional: true, caffeineRelevant: false, stimRelevant: false, requiresMarketingForPush: true },
    priority: 74,
    cta: t("common:offers.copyPartnerCode"),
    reason: t("common:offers.becauseYouReOnThe"),
    genericReason: t("common:offers.n4coreGymPartnerPerk"),
    status: ctx.redeemedIds.includes("offer-puregym") ? "redeemed" : "active",
  });

  // 6. 4Core Foundation community offer (described generally, no per-can figures)
  raw.push({
    id: "offer-foundation",
    title: t("common:offers.n4coreFoundationCommunitySession"),
    body: t("common:offers.joinOurSaturdayStrengthClinic"),
    type: "foundation",
    value: "COMMUNITY",
    expiresAt: hoursFromNowIso(120),
    audience: { promotional: false, caffeineRelevant: false, stimRelevant: false, requiresMarketingForPush: false },
    priority: 70,
    cta: t("common:offers.reserveSpot"),
    reason: t("common:offers.openToAll4coreCommunity"),
    genericReason: t("common:offers.n4coreFoundationCommunity"),
    status: ctx.redeemedIds.includes("offer-foundation") ? "redeemed" : "active",
  });

  // 7. Lapsed user win-back (shown when user has 0 scans)
  if (ctx.scans === 0) {
    raw.push({
      id: "offer-winback",
      title: t("common:offers.welcomeBack20OffA"),
      body: t("common:offers.pickAnyNonStimMix"),
      type: "discount",
      code: "BACK20",
      value: t("common:offers.n20Off"),
      expiresAt: hoursFromNowIso(48),
      audience: { promotional: true, caffeineRelevant: false, stimRelevant: false, requiresMarketingForPush: true },
      priority: 96,
      cta: t("common:offers.copy20Code"),
      reason: t("common:offers.becauseYouHavenTScanned"),
      genericReason: t("common:offers.starter6PackOffer"),
      status: ctx.redeemedIds.includes("offer-winback") ? "redeemed" : "active",
    });
  }

  // 8. Expired sample offer so users can see expired state
  raw.push({
    id: "offer-expired-autumn",
    title: t("common:offers.autumnLaunchFreeShakerWith"),
    body: t("common:offers.limitedLaunchBundleForEarly"),
    type: "bundle",
    code: "AUTUMNSHAKER",
    value: "EXPIRED",
    expiresAt: new Date(Date.now() - 48 * 3_600_000).toISOString(),
    audience: { promotional: true, caffeineRelevant: false, stimRelevant: false, requiresMarketingForPush: true },
    priority: 10,
    cta: t("common:offers.ended"),
    reason: t("common:offers.previousMemberDrop"),
    genericReason: t("common:offers.previousMemberDrop"),
    status: "expired",
  });

  return raw
    .filter((o) => isOfferAllowedInApp(o, ctx.age))
    .map((o) => ({
      ...o,
      reason: ctx.marketingConsent ? o.reason : o.genericReason,
    }))
    .sort((a, b) => {
      const rank = (s: Offer["status"]) => (s === "active" ? 0 : s === "redeemed" ? 1 : 2);
      if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
      return b.priority - a.priority;
    });
}

export function formatCountdown(iso: string, nowMs = Date.now()): string {
  const diff = new Date(iso).getTime() - nowMs;
  if (diff <= 0) return "Ended";
  const hrs = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    return t("common:offers.dHLeft", { days, value: hrs % 24 });
  }
  return t("common:offers.hMLeft", { hrs, mins });
}

export function offerTypeLabel(type: OfferType): string {
  switch (type) {
    case "double-points":
      return t("common:offers.doublePoints");
    case "discount":
      return "Discount";
    case "bundle":
      return "Bundle";
    case "drop":
      return t("common:offers.launchDrop");
    case "partner":
      return "Partner";
    case "foundation":
      return "Foundation";
  }
}