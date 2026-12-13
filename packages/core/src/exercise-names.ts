/**
 * Exercise names are in sentence case: "Barbell bench press", not "Barbell Bench Press". Proper nouns ("Romanian
 * deadlift"), abbreviations ("RDL", "EZ-bar curl") and brand names ("SkiErg") keep their capitals.
 */

/** Words that keep their capital wherever they fall in a name. */
const PROPER = new Set([
  "Arnold", "Bulgarian", "Copenhagen", "Cossack", "Jefferson", "Kroc", "Landmine-free", "Larsen", "Meadows", "Nordic", "Pallof",
  "Pendlay", "Romanian", "Russian", "Smith", "Spanish", "Tate", "Turkish", "Viking", "Zercher", "Zottman",
]);

function casePart(part: string, first: boolean): string {
  const bare = part.replace(/[^A-Za-z0-9’']/g, "").replace(/[’']s$/, "");
  const keep =
    PROPER.has(bare) ||
    /\d/.test(bare) ||
    // RDL, DB, EZ: abbreviations. T in T-bar.
    (/^[A-Z]+$/.test(bare) && bare !== "A") ||
    // SkiErg: a brand with a capital inside it.
    /[a-z][A-Z]/.test(bare);
  if (keep) return part;
  const lower = part.toLowerCase();
  return first ? lower.replace(/[a-z]/, (c) => c.toUpperCase()) : lower;
}

/** An exercise name in sentence case. Already sentence-case names come back as they are. */
export function sentenceCase(name: string): string {
  let first = true;
  return name
    .trim()
    .split(/(\s+)/)
    .map((word) => {
      if (!word.trim()) return word;
      const out = word.split("-").map((part, i) => casePart(part, first && i === 0)).join("-");
      first = false;
      return out;
    })
    .join("");
}
