// How many notifications are on, as the Notifications screen shows them, for the Profile row's “n on”. Pure.
import { COACH_REPLACES, type CoachSwitches } from "./coach-push.ts";
import { NOTIFICATION_TYPES, type NotificationPrefs, type NotificationType } from "./preferences.ts";
import { switchOn } from "./push.ts";

/**
 * The switches on that the screen shows: each row it lists (news and offers never for an under 18; social and messaging
 * as an under 18 sees them), with the coach switches in place of the two rows they replace once the account has them
 * (coach not null). Quiet hours are not a notification, so never counted.
 */
export function notificationsOnCount(prefs: NotificationPrefs, minor: boolean, coach: Pick<CoachSwitches, "digest" | "session" | "streak"> | null): number {
  const shown = NOTIFICATION_TYPES.filter((type) => !(minor && type.id === "newsOffers") && !(coach && COACH_REPLACES.includes(type.id)));
  const rows = shown.filter((type) => switchOn(type.id as NotificationType, prefs, minor)).length;
  return rows + (coach ? [coach.digest, coach.session, coach.streak].filter(Boolean).length : 0);
}
