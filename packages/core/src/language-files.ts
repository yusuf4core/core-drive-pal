// The language files, one folder per language and one file per namespace (see i18n.ts and docs/languages.md).
// JSON import attributes let Bun, Metro and Deno all read them as they are.
import coach from "../languages/en-GB/coach.json" with { type: "json" };
import collections from "../languages/en-GB/collections.json" with { type: "json" };
import common from "../languages/en-GB/common.json" with { type: "json" };
import cues from "../languages/en-GB/cues.json" with { type: "json" };
import diet from "../languages/en-GB/diet.json" with { type: "json" };
import emails from "../languages/en-GB/emails.json" with { type: "json" };
import errors from "../languages/en-GB/errors.json" with { type: "json" };
import exercises from "../languages/en-GB/exercises.json" with { type: "json" };
import exerciseSheet from "../languages/en-GB/exerciseSheet.json" with { type: "json" };
import exportStrings from "../languages/en-GB/export.json" with { type: "json" };
import fuel from "../languages/en-GB/fuel.json" with { type: "json" };
import fuelPastDay from "../languages/en-GB/fuelPastDay.json" with { type: "json" };
import game from "../languages/en-GB/game.json" with { type: "json" };
import inbox from "../languages/en-GB/inbox.json" with { type: "json" };
import intervals from "../languages/en-GB/intervals.json" with { type: "json" };
import links from "../languages/en-GB/links.json" with { type: "json" };
import metrics from "../languages/en-GB/metrics.json" with { type: "json" };
import notifications from "../languages/en-GB/notifications.json" with { type: "json" };
import nutrients from "../languages/en-GB/nutrients.json" with { type: "json" };
import plan from "../languages/en-GB/plan.json" with { type: "json" };
import planExtras from "../languages/en-GB/planExtras.json" with { type: "json" };
import plus from "../languages/en-GB/plus.json" with { type: "json" };
import recap from "../languages/en-GB/recap.json" with { type: "json" };
import routes from "../languages/en-GB/routes.json" with { type: "json" };
import screens from "../languages/en-GB/screens.json" with { type: "json" };
import share from "../languages/en-GB/share.json" with { type: "json" };
import squad from "../languages/en-GB/squad.json" with { type: "json" };
import todayBrief from "../languages/en-GB/todayBrief.json" with { type: "json" };
import train from "../languages/en-GB/train.json" with { type: "json" };

type Strings = { [key: string]: string | string[] | Strings };

export const RESOURCES: Record<string, Record<string, Strings>> = {
  "en-GB": { coach, collections, common, cues, diet, emails, errors, exercises, exerciseSheet, export: exportStrings, fuel, fuelPastDay, game, inbox, intervals, links, metrics, notifications, nutrients, plan, planExtras, plus, recap, routes, screens, share, squad, todayBrief, train },
};
