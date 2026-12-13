// Writes src/data/licences.json: every package the app depends on directly, with its licence and notice, plus code
// we ship under its own terms (THIRD_PARTY_NOTICES.md). Run after adding or updating a package: bun run licences.
// tests/licences.test.ts fails when a dependency is missing from the file.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(here, "package.json"), "utf8"));

const repoUrl = (r) => {
  const u = typeof r === "string" ? r : r?.url;
  if (!u) return null;
  return u.replace(/^git\+/, "").replace(/\.git$/, "").replace(/^git:\/\//, "https://").replace(/^github:/, "https://github.com/").replace(/^(?!https?:)([\w-]+\/[\w.-]+)$/, "https://github.com/$1");
};

const out = [];
for (const name of Object.keys(pkg.dependencies).sort()) {
  if (String(pkg.dependencies[name]).startsWith("workspace:")) continue;
  // Some packages don't export package.json: look in node_modules, here then at the root.
  const dir = [join(here, "node_modules", name), join(here, "../../node_modules", name)].find((d) => existsSync(join(d, "package.json")));
  if (!dir) throw new Error(`Can't find ${name}. Run bun install first.`);
  const p = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(f));
  const text = file ? readFileSync(join(dir, file), "utf8").trim() : null;
  out.push({ name, version: p.version, licence: typeof p.license === "string" ? p.license : (p.license?.type ?? "See package"), url: repoUrl(p.repository) ?? p.homepage ?? null, text });
}

// Code copied into the app, not installed as a package.
const notices = readFileSync(join(here, "THIRD_PARTY_NOTICES.md"), "utf8");
for (const section of notices.split(/\n## /).slice(1)) {
  const head = /^(.+?) ([\d.]+)\n\n([\s\S]*)$/.exec(section);
  if (!head) continue;
  const [, name, version, rest] = head;
  const text = /```text\n([\s\S]*?)```/.exec(rest)?.[1]?.trim() ?? null;
  const about = rest.split("```")[0].trim();
  const url = /https:\/\/\S+?(?=\.?\s)/.exec(about)?.[0] ?? null;
  const entry = { name, version, licence: /Licen[cs]e: ([\w .-]+?)\.(?:\s|$)/.exec(about)?.[1] ?? "MIT", url, text, note: about.split("\n")[0].trim() };
  // Also installed: one entry, with what we use it for.
  const i = out.findIndex((e) => e.name === entry.name);
  if (i >= 0) out[i] = { ...out[i], ...entry, url: entry.url ?? out[i].url, text: entry.text ?? out[i].text };
  else out.push(entry);
}

if (!existsSync(join(here, "src/data"))) throw new Error("Run from apps/mobile");
writeFileSync(join(here, "src/data/licences.json"), `${JSON.stringify(out, null, 1)}\n`);
console.log(`Wrote ${out.length} licences to src/data/licences.json`);
