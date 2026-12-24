// Which health apps a screen may name. Health Connect is Android only and behind a flag (FEATURES.healthConnect in the
// app), so on iPhone, and on Android with the flag off, no screen names it: only what that phone can connect.
import { t as tx } from "./i18n.ts";

export type HealthAppPhone = {
  /** Platform.OS. */
  platform: string;
  /** FEATURES.healthConnect. */
  healthConnect: boolean;
};

/** Whether this phone can connect Health Connect, and so whether any screen may name it. */
export const namesHealthConnect = (p: HealthAppPhone): boolean => p.platform === "android" && p.healthConnect === true;

/** Profile > Privacy and safety > Connected apps: the apps this phone can connect. */
export const connectedAppsSummary = (p: HealthAppPhone): string =>
  namesHealthConnect(p) ? tx("screens:settings.privacy.stravaGoogleHealthHealthConnect") : tx("screens:settings.privacy.stravaGoogleHealth");

/** Nutrition: sessions from other apps add calories only with the switch on. */
export const burnBackLine = (p: HealthAppPhone, energy: string): string =>
  namesHealthConnect(p) ? tx("screens:settings.nutrition.sessionsFromStravaGoogleHealth", { energy }) : tx("screens:settings.nutrition.sessionsFromStravaOrGoogleHealth", { energy });

/** Body metrics: readings that come in from apps. */
export const bodyFromAppsLine = (p: HealthAppPhone): string => (namesHealthConnect(p) ? tx("screens:body.fromApps") : tx("screens:body.fromGoogleHealth"));

/** The steps challenge: where steps come from. */
export const stepsChallengeLine = (p: HealthAppPhone): string =>
  namesHealthConnect(p) ? tx("screens:squad.challengeNew.n10000StepsADay") : tx("screens:squad.challengeNew.n10000StepsADayGoogleHealth");
