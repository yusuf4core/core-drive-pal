// Rules that keep the hosted test suites on the test project (4core-test) and off the live project. Pure, so they are
// tested on their own (packages/api/tests/test-project-guard.test.ts). scripts/test-project.ts applies them before a
// run, and scripts/not-live.ts applies targetProblem inside every suite, however it was started.
import { LIVE_ONLY, isLocalUrl } from "./local-guard";

/** The test project's name in the Supabase dashboard. The runner checks it through the Management API. */
export const TEST_PROJECT_NAME = "4core-test";

/** The settings file for the test project, at the repository root (git-ignored by .env*). */
export const TEST_ENV_FILE = ".env.test";

/** The settings a test project run gets from .env.test. Everything else is dropped from the child's environment. */
export const TEST_KEYS = [
  "SUPABASE_PROJECT_REF",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_DB_PASSWORD",
  "SUPABASE_ACCESS_TOKEN",
  "SEED_EMAIL",
  "SEED_PASSWORD",
  "GOOGLE_ID_TOKEN",
] as const;

/** The personal access token belongs to the Supabase account, not to a project, so it may be the same as live's. */
export const MAY_MATCH_LIVE = new Set(["SUPABASE_ACCESS_TOKEN"]);

/** The suites that need a hosted project, by the name after test: in package.json, and the file each runs. */
export const HOSTED_SUITES: Record<string, string> = {
  rls: "packages/api/tests/rls.ts",
  functions: "packages/api/tests/functions.ts",
  "game-sync": "packages/api/tests/game-sync.ts",
  onboarding: "packages/api/tests/onboarding.ts",
  fuel: "packages/api/tests/fuel.ts",
  workouts: "packages/api/tests/workouts.ts",
  "health-connect": "packages/api/tests/health-connect.ts",
  squad: "packages/api/tests/squad.ts",
  "social-sign-in": "packages/api/tests/social-sign-in.ts",
  "delete-account": "packages/api/tests/delete-account.ts",
  "share-links": "packages/api/tests/share-links.ts",
  push: "packages/api/tests/push-send.ts",
  "coach-push": "packages/api/tests/coach-push.ts",
  "sim-user": "packages/api/scripts/sim-user.ts",
  "sim-engine": "packages/api/scripts/sim-engine-members.ts",
};

/**
 * test: scripts in package.json that are allowed not to go through the runner, each with why. None today: every test:
 * script needs a hosted project. A new local-only one is added here, with its reason, or the guard test fails.
 */
export const LOCAL_ONLY_TEST_SCRIPTS: Record<string, string> = {};

/** The set-up scripts that may also target the test project (they still target live from main, as before). */
export const SETUP_SCRIPTS: Record<string, string> = {
  "db-push": "packages/api/scripts/db-push.ts",
  "auth-config": "packages/api/scripts/auth-config.ts",
  "push-cron": "packages/api/scripts/push-cron.ts",
  seed: "packages/api/scripts/seed.ts",
};

/** The project ref in a hosted Supabase URL (https://<ref>.supabase.co), or null for anything else. */
export function refOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const { protocol, hostname } = new URL(url);
    const match = /^([a-z0-9]{20})\.supabase\.co$/.exec(hostname);
    return protocol === "https:" && match ? match[1]! : null;
  } catch {
    return null;
  }
}

function liveRefOf(live: Record<string, string>): string | null {
  return live["SUPABASE_PROJECT_REF"] || refOf(live["SUPABASE_URL"]);
}

/**
 * Why a test project run must not start, or null when it may. The settings must name one hosted project, its URL must
 * be that project's, and no value may come from the live .env (the account-wide access token aside).
 */
export function testProjectProblem(test: Record<string, string>, live: Record<string, string>): string | null {
  for (const key of ["SUPABASE_PROJECT_REF", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]) {
    if (!test[key]) return `${key} is missing from ${TEST_ENV_FILE}.`;
  }
  const ref = test["SUPABASE_PROJECT_REF"]!;
  if (refOf(test["SUPABASE_URL"]) !== ref) return `SUPABASE_URL in ${TEST_ENV_FILE} is not the URL of SUPABASE_PROJECT_REF.`;
  if (ref === liveRefOf(live)) return `${TEST_ENV_FILE} points at the live project. Refusing.`;
  const liveValues = new Set(Object.values(live).filter((v) => v.length >= 8));
  for (const [key, value] of Object.entries(test)) {
    if (!MAY_MATCH_LIVE.has(key) && liveValues.has(value)) return `${key} in ${TEST_ENV_FILE} is a value from the live .env. Refusing.`;
  }
  return null;
}

/** Why the project the Management API names is not the test project, or null when it is. */
export function projectNameProblem(name: string | undefined): string | null {
  return name === TEST_PROJECT_NAME ? null : `The project in ${TEST_ENV_FILE} is not named ${TEST_PROJECT_NAME}. Refusing.`;
}

/**
 * Why a step that changes the test project's database (bootstrap, match-grants) must not run, or null when it may: the
 * Management API must name the project 4core-test just before the write, and it must not be the live project.
 */
export function writeStepProblem(projectName: string | undefined, ref: string | undefined, live: Record<string, string>): string | null {
  if (!ref) return "No project ref. Refusing.";
  if (ref === liveRefOf(live)) return "That is the live project. Nothing is ever written to live from here. Refusing.";
  return projectNameProblem(projectName);
}

/**
 * The environment a test project child process runs with: the shell's, minus every name in the live .env and every
 * name that could point at the live project, plus the test project's settings.
 */
export function testProjectEnv(shell: Record<string, string | undefined>, test: Record<string, string>, live: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(shell)) {
    if (value !== undefined && !LIVE_ONLY.test(key) && !(key in live)) out[key] = value;
  }
  for (const key of TEST_KEYS) if (test[key]) out[key] = test[key];
  return out;
}

/**
 * Why a suite must stop, or null when it may run. Used inside every hosted suite (scripts/not-live.ts), however it was
 * started. A positive check: the suite may reach only this machine (the local stack) or the project named in
 * .env.test. Any other hosted URL is refused, including when neither .env nor .env.test can be read.
 */
export function targetProblem(env: Record<string, string | undefined>, test: Record<string, string>, live: Record<string, string>): string | null {
  const refuse = (why: string) => `${why} Hosted tests run on the test project (bun run test:<name>) or the local stack (bun run local:test -- <name>) only.`;
  const liveRef = liveRefOf(live);
  const url = env["SUPABASE_URL"];
  const targets = [refOf(url), env["SUPABASE_PROJECT_REF"] || null];
  if (liveRef && targets.includes(liveRef)) return refuse("These settings point at the live project.");
  const liveValues = new Set(Object.values(live).filter((v) => v.length >= 8));
  for (const key of ["SUPABASE_URL", "SUPABASE_PROJECT_REF", "SUPABASE_SECRET_KEY", "SUPABASE_PUBLISHABLE_KEY"]) {
    const value = env[key];
    if (value && liveValues.has(value)) return refuse(`${key} is a value from the live .env.`);
  }
  const testRef = refOf(test["SUPABASE_URL"]) === test["SUPABASE_PROJECT_REF"] ? test["SUPABASE_PROJECT_REF"] : undefined;
  if (env["SUPABASE_PROJECT_REF"] && env["SUPABASE_PROJECT_REF"] !== testRef) return refuse("SUPABASE_PROJECT_REF is not the test project.");
  if (!url || isLocalUrl(url)) return null;
  const ref = refOf(url);
  if (!ref) return refuse("SUPABASE_URL is neither this machine nor a Supabase project.");
  if (!testRef && (test["SUPABASE_PROJECT_REF"] || test["SUPABASE_URL"])) {
    return refuse(`${TEST_ENV_FILE} does not name one project: its SUPABASE_URL is not the URL of its SUPABASE_PROJECT_REF.`);
  }
  if (!testRef) return refuse(`${TEST_ENV_FILE} cannot be read, so this hosted URL cannot be shown to be the test project.`);
  if (testRef === liveRef) return refuse(`${TEST_ENV_FILE} points at the live project.`);
  if (ref !== testRef) return refuse("SUPABASE_URL is not the test project.");
  return null;
}

/** The two settings files a runner reads: the test project's, and the live one only to keep its values out. */
export function readSettings(read: (file: string) => Record<string, string>): { test: Record<string, string>; live: Record<string, string> } {
  return { test: read(TEST_ENV_FILE), live: read(".env") };
}

/**
 * Runs a write to the test project's database only after the Management API names the project 4core-test, asked just
 * before the write, and only if it is not the live project.
 */
export async function guardedWrite(ref: string | undefined, live: Record<string, string>, lookupName: (ref: string) => Promise<string | undefined>, write: () => Promise<void>): Promise<void> {
  const problem = writeStepProblem(ref ? await lookupName(ref) : undefined, ref, live);
  if (problem) throw new Error(problem);
  await write();
}

/** Flags that would send functions-deploy somewhere other than the test project. The runner refuses them. */
export function deployArgsProblem(args: string[]): string | null {
  const target = args.find((a) => /^--(remote|project-ref|linked|db-url|local)(=|$)/.test(a));
  return target ? `functions-deploy always targets the test project; ${target.split("=")[0]} is not allowed.` : null;
}
