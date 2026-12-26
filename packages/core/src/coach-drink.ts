// The owner's rule: nothing about the 4Core Fuel drink in the coach's replies. A reply that names the drink, its
// waitlist or its website (4corefuel.com) is refused by replyBreaks (coach.ts) and replaced with the claims line, as a
// reply that makes a claim about a 4Core drink is. Pure, explicit .ts imports (none needed) so Deno can bundle it.
//
// What stays nameable:
// - the Fuel tab (“log it on the Fuel tab”, “the 4Core Fuel tab”), and fuel, fuelling and sports drinks in general;
// - 4Core cans: the member scans and logs them, the coach sees them in their food log and is told it may say what a
//   can's label lists. Whether the cans are the same product as 4Core Fuel is for the owner to say; this rule does not
//   reach them until then;
// - app.4corefuel.com, the 4Core app's own web pages (privacy, terms, delete account), which are not the drink's site.
//
// The match ignores case, spacing (none, several, no-break), hyphens, dots and underscores between the words,
// apostrophes (straight or typographic), invisible characters, “four” for 4, and https:// or www. before the site.

/** Before matching: lower case, invisible characters out, every apostrophe one kind, hyphens and underscores spaces. */
export function normaliseForDrink(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[​-‍⁠﻿­]/g, "")
    .replace(/[‘’ʼʻ′`´]/g, "'")
    .replace(/[‐-―−_-]/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * The words the coach never says, after normaliseForDrink. Each is one way of naming the drink, its waitlist or its
 * site; the Fuel tab and app.4corefuel.com are left out by the lookarounds.
 */
export const DRINK_NAMES: readonly RegExp[] = [
  // 4Core Fuel, 4core fuel, 4 Core Fuel, 4-Core-Fuel, 4CoreFuel, 4Core’s Fuel, four core fuel, and so the site
  // 4corefuel.com however it is written (https://, www., “dot com”), but not app.4corefuel.com and not the Fuel tab.
  /(?<!\bapp\.)(?<![a-z0-9])(?:4|four) ?core(?: ?'s)? ?(?:\. ?)?fuel(?! ?(?:tab|screen|page|section|log|diary)\b)(?![a-z])/,
  // The waitlist: waitlist, wait list, wait-list (“waiting list” only near the drink, below).
  /\bwait ?lists?\b/,
];

/** “Waiting list”, which in British English is often a GP's or a physio's: refused only beside fuel, a drink or 4Core. */
const NEAR_THE_DRINK = [/\bwaiting lists?\b/, /\b(?:fuel|drinks?|(?:4|four) ?core)\b/];

/** Whether a coach reply names the 4Core Fuel drink, its waitlist or 4corefuel.com. */
export function namesTheDrink(text: string): boolean {
  const s = normaliseForDrink(text);
  if (DRINK_NAMES.some((p) => p.test(s))) return true;
  return NEAR_THE_DRINK.every((p) => p.test(s));
}
