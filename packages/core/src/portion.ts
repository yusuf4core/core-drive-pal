// How portions read: what was eaten ("1.5 bowls (120 g)"), not the serving it was measured in ("1 bowl (80g)").

/** Units always follow a number with a space: "120 g", "250 ml", "30 mg", "20 kg", "300 kcal". */
import { t } from "./i18n.ts";
export function spaceUnits(text: string): string {
  return text.replace(/(\d)\s*(kcal|kg|mg|ml|g)\b/gi, (_, d: string, u: string) => `${d} ${u.toLowerCase()}`);
}

/** A whole number above 10, otherwise one decimal place: 120, 7.5, 1.5. */
export function fmtPortion(n: number): string {
  const r = Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return String(r);
}

// Words that describe a size rather than count a thing, and units, stay as they are: "1.5 medium", "2 tbsp".
const UNCOUNTED = new Set(["medium", "large", "small", "regular", "whole", "mini", "tbsp", "tsp", "g", "ml", "oz", "x"]);
const IRREGULAR: Record<string, string> = { half: "halves", loaf: "loaves", leaf: "leaves", knife: "knives", serving: "servings" };
const SINGULAR = Object.fromEntries(Object.entries(IRREGULAR).map(([one, many]) => [many, one]));

function pluralWord(word: string): string {
  const w = word.toLowerCase();
  if (UNCOUNTED.has(w)) return word;
  if (IRREGULAR[w]) return IRREGULAR[w]!;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  return `${word}s`;
}

function singularWord(word: string): string {
  const w = word.toLowerCase();
  if (UNCOUNTED.has(w)) return word;
  if (SINGULAR[w]) return SINGULAR[w]!;
  if (/[^aeiou]ies$/i.test(word)) return `${word.slice(0, -3)}y`;
  if (/(ss|x|z|ch|sh)es$/i.test(word)) return word.slice(0, -2);
  if (/[^s]s$/i.test(word)) return word.slice(0, -1);
  return word;
}

/** A noun for a count: the last word is singular for exactly 1 and plural otherwise. "1 bowl", "1.5 bowls", "2 grab bags". */
export function nounFor(noun: string, count: number): string {
  const words = noun.trim().split(/\s+/);
  const last = words.pop() ?? "";
  const one = singularWord(last);
  return [...words, count === 1 ? one : pluralWord(one)].join(" ");
}

export type ServingParts = {
  /** How many of the noun one serving is: 1 in "1 bowl (80g)", 2 in "2 slices (90g)". Null for "Half tin (200g)". */
  count: number | null;
  /** The thing counted, singular: "bowl", "slice". Empty for a plain weight such as "150g". */
  noun: string;
  /** Grams or millilitres in one serving, when the label says. */
  mass: number | null;
  unit: "g" | "ml" | null;
};

const NUM = String.raw`(\d+(?:\.\d+)?)`;

/** Reads a serving label such as "1 bowl (80g)", "2 slices (90 g)", "150g", "1 can" or "Half tin (200g)". */
export function parseServingLabel(label: string): ServingParts {
  const text = spaceUnits(label.trim());
  let m = text.match(new RegExp(`^${NUM} (g|ml)$`, "i"));
  if (m) return { count: null, noun: "", mass: Number(m[1]), unit: m[2]!.toLowerCase() as "g" | "ml" };
  m = text.match(new RegExp(`^${NUM}\\s+(.+?)\\s*\\(${NUM} (g|ml)\\)$`, "i"));
  if (m) return { count: Number(m[1]), noun: nounFor(m[2]!, 1), mass: Number(m[3]), unit: m[4]!.toLowerCase() as "g" | "ml" };
  m = text.match(new RegExp(`^(.+?)\\s*\\(${NUM} (g|ml)\\)$`, "i"));
  if (m) return { count: null, noun: m[1]!, mass: Number(m[2]), unit: m[3]!.toLowerCase() as "g" | "ml" };
  m = text.match(new RegExp(`^${NUM}\\s+(.+)$`));
  if (m) return { count: Number(m[1]), noun: nounFor(m[2]!, 1), mass: null, unit: null };
  return { count: null, noun: text, mass: null, unit: null };
}

/**
 * What a number of servings comes to, in words: 1.5 of "1 bowl (80g)" is "1.5 bowls (120 g)", 0.5 of
 * "2 slices (90g)" is "1 slice (45 g)", 2 of "150g" is "300 g". A label with no count reads "2 × half tin (400 g)".
 */
export function servingsText(label: string, servings: number, saved?: { mass: number; unit: "g" | "ml" }): string {
  const parsed = parseServingLabel(label);
  // A saved serving weight wins over the label, which may not say it ("1 can") or may round it.
  const p = saved ? { ...parsed, mass: saved.mass, unit: parsed.unit ?? saved.unit } : parsed;
  const mass = p.mass !== null && p.unit ? `${fmtPortion(p.mass * servings)} ${p.unit}` : null;
  if (!p.noun) return mass ?? spaceUnits(label.trim());
  const withMass = mass ? ` (${mass})` : "";
  if (p.count !== null) {
    const count = Math.round(p.count * servings * 10) / 10;
    return `${fmtPortion(count)} ${nounFor(p.noun, count)}${withMass}`;
  }
  if (servings === 1) return `${p.noun}${withMass}`;
  return `${fmtPortion(servings)} × ${p.noun.charAt(0).toLowerCase()}${p.noun.slice(1)}${withMass}`;
}

/** Just the count, for a total line: 1.5 of "1 bowl (80g)" is "1.5 bowls". Falls back to servings. */
export function servingsCount(label: string, servings: number): string {
  const p = parseServingLabel(label);
  if (p.count !== null && p.noun) {
    const count = Math.round(p.count * servings * 10) / 10;
    return `${fmtPortion(count)} ${nounFor(p.noun, count)}`;
  }
  const n = Math.round(servings * 10) / 10;
  return t("fuel:portion.serving", { count: n, portion: fmtPortion(n) });
}

/** Grams or millilitres for a serving label: millilitres when the label measures in ml. */
export function massUnitOf(label: string, drink = false): "g" | "ml" {
  return drink || /\d\s*ml\b/i.test(label) ? "ml" : "g";
}
