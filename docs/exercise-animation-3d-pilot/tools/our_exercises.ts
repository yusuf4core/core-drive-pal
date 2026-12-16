// Writes sources/our-exercises.tsv (id, name) from the app's exercise library, for tools/library_match.py.
// Usage: bun tools/our_exercises.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXERCISES } from "../../../packages/core/src/exercises.ts";

const rows = Object.values(EXERCISES).map((e) => `${e.id}\t${e.name}`);
writeFileSync(join(import.meta.dir, "..", "sources", "our-exercises.tsv"), rows.join("\n") + "\n");
console.log(rows.length, "exercises");
