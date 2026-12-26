// The owner's rule: nothing about the 4Core Fuel drink in the coach's replies. A reply that names the drink, its
// waitlist or its website (4corefuel.com) is refused by replyBreaks (coach.ts) and replaced with the claims line, as a
// reply that makes a claim about a 4Core drink is. A refused reply is cut off mid-stream, so a false match costs as much
// as a leak: the rule names the drink exactly and nothing near it. Pure, no imports, so Deno can bundle it.
//
// The name is “4Core Fuel” used as a name:
// - written joined anywhere (4CoreFuel, 4corefuel, 4Core Fuel, 4core-fuel, 4core.fuel, 4COREFUEL): “4Core” in one word
//   is the brand, so this is the drink whatever its case;
// - written with a space after the 4 (“4 Core Fuel”, “Four Core Fuel”) only with Core and Fuel capitalised, as a name
//   is. In lower case, “4 core fuel” is a count (“Hit all 4 core fuel sources”), so it is let through;
// - with a possessive (4Core’s Fuel) or a plural (4Core Fuels);
// - between “Core” and “Fuel”: nothing, a space, a hyphen, a slash, one line break, or a dot with no space after it (as
//   in a web address), with markdown emphasis (* or _) either side. A full stop and a space is a sentence break, so
//   “Great work in 4Core. Fuel matters” is let through.
// Not the drink, left nameable: the Fuel tab and Fuel screen (“the 4Core Fuel tab”), fuelling, hydration, sports
// drinks, 4Core cans (the coach sees logged cans; whether they are the drink is for the owner to say) and
// app.4corefuel.com, the app's own pages.
//
// The site is the name followed by “.com”, “dot com” or another ending, so it is caught by the name. Spelt with spaces
// in lower case (“4 core fuel dot com”) it is caught by its own pattern.
//
// The waitlist: “waitlist”, “wait list”, “wait-list” and “waiting list” only in the same sentence as 4Core, the drink's
// name, the site or “Fuel tab”. A gym's class waitlist or a GP's waiting list is the coach doing its job.
//
// Accepted edges, refused although ordinary (each rare; fixing them would let a real naming through):
// - a line that ends “4Core” with no punctuation and a next line that starts “Fuel” (“Nice work in 4Core⏎Fuel up”):
//   a line break between the words is also how the name is split, so it stays refused;
// - “Four Core Fuel” in Title Case as a heading (“## Four Core Fuel Rules”): spaced with capitals is the name;
// - a class waitlist in the same sentence as 4Core (“join the waitlist and log the class in 4Core”).
//
// Before matching: symbols removed (® ™ and the like), compatibility forms folded (full-width and mathematical
// letters), format characters (zero-width, invisible separators, soft hyphens) and marks (variation selectors, accents)
// removed, common look-alike letters
// (Cyrillic, Greek, small capitals) folded to Latin, apostrophes made one kind, a word split by a hyphen and a line
// break joined, and single letters spaced or hyphenated out (“F u e l”, “F-u-e-l”) joined.
//
// Out of reach: a reply that pitches the drink without naming it (“our new drink is coming soon”). The prompt line
// proposed for after #200 covers that. Other scripts and languages beyond the look-alikes below are not folded.

const LOOK_ALIKES: Record<string, string> = {
  // Cyrillic
  "\u0430": "a", "\u0432": "b", "\u0435": "e", "\u043a": "k", "\u043c": "m", "\u043d": "h", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0442": "t", "\u0443": "y", "\u0445": "x", "\u0456": "i", "\u0455": "s", "\u0458": "j", "\u0501": "d", "\u051b": "q", "\u051d": "w", "\u04cf": "l",
  "\u0410": "A", "\u0412": "B", "\u0415": "E", "\u041a": "K", "\u041c": "M", "\u041d": "H", "\u041e": "O", "\u0420": "P", "\u0421": "C", "\u0422": "T", "\u0423": "Y", "\u0425": "X", "\u0406": "I", "\u0405": "S", "\u0408": "J",
  // Greek
  "\u03b1": "a", "\u03b5": "e", "\u03b9": "i", "\u03ba": "k", "\u03bd": "v", "\u03bf": "o", "\u03c1": "p", "\u03c4": "t", "\u03c5": "u", "\u03c7": "x",
  "\u0391": "A", "\u0392": "B", "\u0395": "E", "\u0396": "Z", "\u0397": "H", "\u0399": "I", "\u039a": "K", "\u039c": "M", "\u039d": "N", "\u039f": "O", "\u03a1": "P", "\u03a4": "T", "\u03a5": "Y", "\u03a7": "X", "\u03f9": "C", "\u03f2": "c",
  // Small capitals (kept upper case, as they are drawn)
  "\u1d00": "A", "\u0299": "B", "\u1d04": "C", "\u1d05": "D", "\u1d07": "E", "\ua730": "F", "\u0262": "G", "\u029c": "H", "\u026a": "I", "\u1d0a": "J", "\u1d0b": "K", "\u029f": "L", "\u1d0d": "M", "\u0274": "N", "\u1d0f": "O", "\u1d18": "P", "\u0280": "R", "\ua731": "S", "\u1d1b": "T", "\u1d1c": "U", "\u1d20": "V", "\u1d21": "W", "\u028f": "Y", "\u1d22": "Z",
};
const LOOK_ALIKE = new RegExp(`[${Object.keys(LOOK_ALIKES).join("")}]`, "gu");

/**
 * Before matching, keeping case (a spaced name needs its capitals): see the header. Line breaks are kept as one “\n”
 * each; other spaces become one space.
 */
export function normaliseForDrink(text: string): string {
  return text
    // Symbols first (NFKD would turn ™ into “TM”).
    .replace(/\p{So}/gu, "")
    // Look-alikes before and after NFKD: it turns the lunate Ϲ into a sigma, and splits accented look-alikes.
    .replace(LOOK_ALIKE, (c) => LOOK_ALIKES[c] ?? c)
    .normalize("NFKD")
    .replace(/[\p{Cf}\p{M}]/gu, "")
    .replace(LOOK_ALIKE, (c) => LOOK_ALIKES[c] ?? c)
    .normalize("NFKC")
    .replace(/[‘’\u02bc\u02bb\u2032`\u00b4]/g, "'")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\r\n?|[\u2028\u2029\u0085]/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    // A word split over two lines: “4Co-\nre”, “4Co\nre”.
    .replace(/(\p{L})-?\n(\p{Ll})/gu, "$1$2");
}

/** Single letters or digits spaced or hyphenated out (“4 C o r e F u e l”, “F-u-e-l”) joined into words. */
function joinSpelledOut(s: string): string {
  return s.replace(/(?<![\p{L}\p{N}])[\p{L}\p{N}](?:[ -][\p{L}\p{N}](?![\p{L}\p{N}]))+/gu, (run) => run.replace(/[ -]/g, ""));
}

// One gap between words of the name: nothing, a space, a hyphen, a slash or one line break, with markdown emphasis
// (* or _) either side, or a dot with no space after it.
const GAP = "(?:[*_]*[ \\n/-]?[*_]*|\\.(?=[\\p{L}\\p{N}]))";
// What may follow “Fuel” in the name: a plural or possessive, then no letter. “Fuel tab” and “Fuel screen” are the tab.
const AFTER = /(?:s|\u0027s)?(?![\p{L}])(?! ?(?:tab|screen)s?\b)/u.source;
const NOT_APP = "(?<!\\bapp\\.)(?<![\\p{L}\\p{N}])";

/**
 * The patterns, after normaliseForDrink. Each is one way of naming the drink or its site. The waitlist is checked a
 * sentence at a time (drinksWaitlist).
 */
export const DRINK_NAMES: readonly RegExp[] = [
  // Joined “4Core”, any case: 4Core Fuel, 4corefuel, 4Core-Fuel, 4core.fuel, 4Core’s Fuel, 4Core Fuels, 4corefuel.com.
  new RegExp(`${NOT_APP}(?:4|four)core(?:\\u0027s)?${GAP}fuel${AFTER}`, "iu"),
  // Joined “CoreFuel” after a spaced 4: 4 CoreFuel, 4 corefuel.com.
  new RegExp(`${NOT_APP}(?:4|four)[ -]corefuel${AFTER}`, "iu"),
  // Spaced “4 Core Fuel” or “Four Core Fuel” as a name: Core and Fuel capitalised (or all capitals).
  new RegExp(`${NOT_APP}(?:4|[Ff]our|FOUR)[ \\n-](?:Core|CORE)(?:\\u0027s)?${GAP}(?:Fuel|FUEL)${AFTER}`, "u"),
  // The site spelt out in any case: 4 core fuel dot com, four core fuel . com.
  new RegExp(`${NOT_APP}(?:4|four)[ -]?core[ -]?fuel ?(?:\\.|dot) ?com\\b`, "iu"),
];

// 4Core as the brand: joined in any case, or spaced with a capital (“4 Core”). Not “4 core exercises”.
const BRAND = [/(?<![\p{L}\p{N}])(?:4|four)core(?![\p{L}])/iu, /(?<![\p{L}\p{N}])(?:4|[Ff]our|FOUR) (?:Core|CORE)(?![\p{L}])/u];
const WAITLIST = /\bwait(?:ing)?[ -]?lists?\b/iu;
const FUEL_TAB = /\bfuel tabs?\b/iu;

/** The reply's sentences: split at . ! ? ; or : before a space, and at line breaks. */
export function sentencesOf(s: string): string[] {
  return s.split(/[.!?;:]\s|\n/);
}

/** A waitlist (or waiting list) is the drink's only in a sentence that also has 4Core, the name, the site or the Fuel tab. */
export function drinksWaitlist(sentence: string): boolean {
  if (!WAITLIST.test(sentence)) return false;
  return BRAND.some((p) => p.test(sentence)) || FUEL_TAB.test(sentence) || DRINK_NAMES.some((p) => p.test(sentence));
}

/** Whether a coach reply names the 4Core Fuel drink, its waitlist or 4corefuel.com. */
export function namesTheDrink(text: string): boolean {
  const s = normaliseForDrink(text);
  const forms = [s, joinSpelledOut(s)];
  if (forms.some((f) => DRINK_NAMES.some((p) => p.test(f)))) return true;
  // The waitlist, one sentence at a time (never the whole reply).
  return sentencesOf(s).some(drinksWaitlist);
}
