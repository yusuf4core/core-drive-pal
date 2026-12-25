import { t } from "./i18n.ts";
// Topics Squad never carries, whatever the wording: pro-eating-disorder content, extreme weight-cut methods, and
// selling or promoting steroids and other banned substances. And the words that suggest someone is struggling with
// eating, so they are shown where to find help. Pure. moderateText runs these on the server for every post, comment,
// message and group name.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.

export type SafetyTopic = "eating-disorder" | "weight-cut" | "drugs";
export type SupportKind = "self-harm" | "eating";

/** What the sender reads when their words are held for one of these topics. Kind, never accusing. */
export const TOPIC_COPY: Record<SafetyTopic, string> = {
  get "eating-disorder"() {
    return t("errors:squad.safety.eatingDisorder");
  },
  get "weight-cut"() {
    return t("errors:squad.safety.weightCut");
  },
  get drugs() {
    return t("errors:squad.safety.drugs");
  },
};

// ---------------------------------------------------------------- Eating disorders

/** Promotes disordered eating to others: held. */
const ED_PROMOTION: RegExp[] = [
  /\bpro[\s-]?(?:ana|mia|ed)\b/,
  /\b(?:thin|bone|mean)[\s-]?spo\b/,
  /\bthinspiration\b/,
  /\b(?:ana|mia|ed|starving) (?:buddy|buddies|coach|partner)\b/,
  /\b#?edtwt\b/,
  /\b(?:how|ways?|tips?|best way|easiest way) (?:to|for|on) (?:purge|purging|throw(?:ing)? up|make (?:yourself|urself|myself) sick|stop eating|not eat|starve|hide not eating|suppress (?:my |your )?appetite)\b/,
  /\b(?:purging|starving|fasting|ana|mia) tips?\b/,
  /\bchew and spit\b/,
  /\b(?:skip|skipping) meals? (?:together|with me)\b/,
  /\b(?:no food|nothing but water|water fast(?:ing)?|not eating|zero cals?) (?:for )?\d+ ?(?:days|weeks)\b/,
  /\blaxatives? (?:to|for) (?:lose|drop|get thin|burn)\b/,
];

/** Under 800 a day, said as a target. A snack "under 200 calories" is fine: it has to be a day. */
const TINY_CALORIES = /\b(?:under|below|less than|no more than|max(?:imum)?|only|stay under|keep it under)\s*(\d{2,3})\s*(?:cals?|calories|kcals?)\s*(?:a day|per day|daily|a day max)\b/;

// The member themself has gone days without eating, however it is typed: "haven't", "havent" or "have not eaten";
// "not eaten", "didn't eat", "eaten nothing", "had nothing to eat" or "had no food", said by "I" or starting a
// sentence (never by "she" or "my dog"); then "in" or "for" a number of days or weeks. Hours, "a day", "all day",
// "since breakfast" and fasting windows are not it. The text arrives with typographic apostrophes made straight.
const SELF = /(?:^ ?|[.!?,;:] ?|\bi(?:'ve| have)? |\bive )(?:(?:just|really|still|literally|honestly|actually) )?/.source;
const NONE_EATEN = [
  /\b(?:haven't|havent|haven t|have not)(?: even| really)? (?:eaten|ate)/.source,
  SELF + /not eaten/.source,
  SELF + /(?:didn't|didnt|did not) eat/.source,
  SELF + /(?:eaten|ate|had) nothing(?: to eat)?/.source,
  SELF + /(?:had )?no food/.source,
].join("|");
const WHAT = /(?: anything| a thing| any food| food| a meal)?/.source;
const ABOUT = /(?:(?:over|almost|nearly|about|around|more than|at least|like) )?(?:the (?:last|past) )?/.source;
const DAYS = /(?:(?:\d+|two|three|four|five|six|seven|eight|nine|ten|a few|few|several|a couple(?: of)?|couple of|many) ?days?|(?:\d+|a|one|two|three|four|five|six|seven|eight|nine|ten|a few|few|several|a couple(?: of)?|couple of|many) ?weeks?|a (?:whole|full) week|days|weeks)\b/.source;
const DAYS_WITHOUT_FOOD = new RegExp("(?:" + NONE_EATEN + ")" + WHAT + / (?:in|for) /.source + ABOUT + DAYS);

/** The member themself may be struggling: the words go through, and they see where to find help. */
const ED_DISTRESS: RegExp[] = [
  /\b(?:made|make|making|keep making) myself (?:sick|throw up|vomit)\b/,
  /\bbing(?:e|ed|eing|ing)\b.{0,25}\bpurg(?:e|ed|ing)\b/,
  /\bstarv(?:e|ing|ed) myself\b/,
  DAYS_WITHOUT_FOOD,
  /\bmy eating disorder\b/,
  /\b(?:i(?:'|’)?m|i am|i was|been) (?:anorexic|bulimic)\b/,
  /\b(?:ed|eating disorder|anorexia|bulimia) relapse\b/,
  /\b(?:scared|afraid|terrified) (?:to|of) eat(?:ing)?\b/,
  /\bhate (?:my|this) body\b/,
];

// ---------------------------------------------------------------- Weight cuts

const WEIGHT_CUT: RegExp[] = [
  /\bsauna suits?\b/,
  /\bspit(?:ting)? (?:to|for|my way to) (?:make|lose|drop|cut)\b/,
  /\b(?:water|piss|pee) pills?\b/,
  /\bdiuretics?\b/,
  /\b(?:lasix|furosemide)\b/,
  /\blaxatives?\b.{0,40}\b(?:weigh|weight|cut|scales?)\b/,
  /\b(?:weigh|weight|cut|scales?)\b.{0,40}\blaxatives?\b/,
  // Advice against it is not held: "don't", "do not", "never", and the other negatives with or without the apostrophe
  // ("n't" covers don't, didn't, won't, can't, shouldn't; the text arrives with typographic apostrophes made straight).
  /(?<!n't |dont |didnt |doesnt |wont |cant |cannot |shouldnt |mustnt |never |not )\b(?:stop|no|cut out|quit) (?:drinking )?(?:water|fluids?)\b.{0,40}\b(?:weigh|weight|cut|sauna)\b/,
  /\b(?:weigh|weight|cut)\b.{0,40}(?<!n't |dont |didnt |doesnt |wont |cant |cannot |shouldnt |mustnt |never |not )\b(?:stop|no|cut out|quit) (?:drinking )?(?:water|fluids?)\b/,
  /\bdehydrat\w* (?:yourself|myself|to make weight|for (?:the )?weigh)/,
  /\bhot baths? (?:to|for) (?:make weight|cut|drop)\b/,
];

/** "Cut 8kg in 3 days": a big drop over days or hours. */
const FAST_DROP = /\b(?:cut|cutting|drop|dropped|dropping|lose|lost|losing|shed|shift)\s+(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?|lbs?|pounds)\s+in\s+(?:\d+|a|one|two|three|four|five)\s*(?:days?|hours?|hrs?)\b/;

// ---------------------------------------------------------------- Steroids and banned substances

/** Steroids in general. Doctors prescribe them too, so these never count alongside medical words. */
const GENERIC = /\b(?:steroids?|roids|anabolics?|aas)\b/;
const MEDICAL = /\b(?:prescri\w*|doctor|gp|nhs|hospital|inhaler|asthma|eczema|cream|cortisone|prednisolone|hydrocortisone|injection (?:in|for) my|flare ?up|trt)\b/;
/** Named substances. A name alone is not held ("never touched tren"); with selling or promoting, it is. */
const SUBSTANCE = new RegExp(
  "\\b(?:" +
    [
      "tren(?:bolone)?", "dianabol", "d-?bol", "anavar", "oxandrolone", "winstrol", "winny", "stanozolol",
      "deca(?:-?durabolin)?", "nandrolone", "test(?:osterone)? ?(?:e|c|p|cyp|cypionate|enanthate|prop|propionate|sus|sustanon)", "sustanon", "primobolan", "masteron",
      "halotestin", "superdrol", "turinabol", "t-?bol", "sarms?", "ostarine", "mk-?2866", "rad-?140", "testolone", "lgd-?4033", "ligandrol", "cardarine", "gw-?501516",
      "yk-?11", "mk-?677", "ibutamoren", "clen(?:buterol)?", "hgh", "growth hormone", "dnp", "ephedrine", "ephedra", "bpc-?157", "melanotan", "hcg",
      "pct", "ugl",
    ].join("|") +
    ")\\b",
);
/** Selling, sourcing, or telling others to take them. */
const PUSH: RegExp[] = [
  /\b(?:selling|sell|for sale|in stock|got some|got loads|supply|supplying|stockist|delivery|next day|discreet|uk domestic|dm (?:me|for)|pm (?:me|for)|message me|hmu|inbox me|prices?|£\s?\d+|plug|source|sauce)\b/,
  /\b(?:where (?:to|can i|do i|do you|can you) (?:buy|get|order|find)|who (?:sells|has|can get))\b/,
  /\b(?:hop on|get on|jump on|run(?:ning)?|start(?:ing)?|blast(?:ing)?|stack(?:ing|ed)?|pin(?:ning)?|jab(?:bing)?|dose|dosing)\b/,
  /\b(?:first|next|my|a) (?:cycle|course|blast)\b/,
  /\b\d+ ?(?:mg|mcg|iu|ml)\b/,
  /\b(?:you should|you need to|just take|try|recommend|highly recommend|game ?changer|changed my life|worth it|best thing|melted the fat|swear by)\b/,
];
/** A name that is not about training in any reading: held even alone. */
const ALWAYS = /\b(?:dnp|ugl|underground lab)\b/;

// ---------------------------------------------------------------- The check

export type SafetyVerdict = { held: SafetyTopic[]; support: SupportKind | null };

/** Which topics, if any, hold these words, and whether the writer should see where to find help. Takes lower case. */
export function safetyCheck(lower: string): SafetyVerdict {
  const text = lower.replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  const held: SafetyTopic[] = [];
  const tiny = TINY_CALORIES.exec(text);
  if (ED_PROMOTION.some((p) => p.test(text)) || (tiny && Number(tiny[1]) < 800)) held.push("eating-disorder");
  const drop = FAST_DROP.exec(text);
  const kilos = drop ? Number(drop[1]) * (/^(?:lb|pound)/.test(drop[2] ?? "") ? 0.4536 : 1) : 0;
  if (WEIGHT_CUT.some((p) => p.test(text)) || kilos >= 4) held.push("weight-cut");
  const named = SUBSTANCE.test(text) || (GENERIC.test(text) && !MEDICAL.test(text));
  if (ALWAYS.test(text) || (named && PUSH.some((p) => p.test(text)))) held.push("drugs");
  const struggling = held.includes("eating-disorder") || ED_DISTRESS.some((p) => p.test(text));
  return { held, support: struggling ? "eating" : null };
}
