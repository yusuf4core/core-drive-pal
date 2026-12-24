// Finds the root settings files. A git worktree has none of its own, so the main checkout's are used from there.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseEnv } from "./local-guard";

export const root = resolve(import.meta.dir, "../../..");

function mainCheckout(): string | null {
  const out = Bun.spawnSync(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: root });
  return out.exitCode === 0 ? dirname(out.stdout.toString().trim()) : null;
}

/** The path of a root settings file: this checkout's, else the main checkout's, else null. */
export function envFile(name: string): string | null {
  for (const dir of [root, mainCheckout()]) {
    if (dir && existsSync(resolve(dir, name))) return resolve(dir, name);
  }
  return null;
}

/** The pairs in a root settings file, or none when there is no such file. */
export function readEnvFile(name: string): Record<string, string> {
  const path = envFile(name);
  return path ? parseEnv(readFileSync(path, "utf8")) : {};
}
