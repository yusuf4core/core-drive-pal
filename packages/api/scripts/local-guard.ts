// Rules that keep local-stack runs away from the live project. Pure, so they are tested on their own
// (packages/api/tests/local-guard.test.ts); scripts/local-stack.ts applies them before anything runs.

/** The settings a local run gets. Everything else is dropped from the environment the child process sees. */
export const LOCAL_KEYS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_DB_URL", "PUSH_SEND_SECRET", "REVENUECAT_WEBHOOK_AUTH", "REVENUECAT_SANDBOX", "STRAVA_SWEEP_SECRET", "STRAVA_SUBSCRIPTION_ID"] as const;

/** Names that point at, or unlock, the live project. A local run never inherits them from the shell. */
export const LIVE_ONLY = /^(SUPABASE_|OPENAI_|RESEND_|EXPO_ACCESS_TOKEN|GOOGLE_|STRAVA_|SENTRY_|POSTHOG_|SEED_|MODERATION_|SUPPORT_|PUSH_SEND_SECRET|REVENUECAT_|EXPO_PUBLIC_)/;

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "::1", "host.docker.internal"]);

export function isLocalUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    return LOCAL_HOSTS.has(new URL(value).hostname);
  } catch {
    return false;
  }
}

/** Reads a dotenv file's text into pairs. Comments and blank lines are skipped; surrounding quotes are removed. */
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).replace(/^export\s+/, "").trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    out[key] = value;
  }
  return out;
}

/**
 * Why a local run must not start, or null when it may. The local settings must point at this machine, carry their
 * own keys, and share no value with the live .env (so a live key copied in by mistake is refused).
 */
export function localStackProblem(local: Record<string, string>, live: Record<string, string>): string | null {
  for (const key of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]) {
    if (!local[key]) return `${key} is missing from .env.local-stack. Run bun run local:start.`;
  }
  if (!isLocalUrl(local["SUPABASE_URL"])) return `SUPABASE_URL in .env.local-stack is ${local["SUPABASE_URL"]}, not this machine.`;
  if (local["SUPABASE_DB_URL"] && !isLocalUrl(local["SUPABASE_DB_URL"].replace(/^postgres(ql)?:/, "http:"))) {
    return "SUPABASE_DB_URL in .env.local-stack is not on this machine.";
  }
  const liveValues = new Set(Object.values(live).filter((v) => v.length >= 8));
  for (const [key, value] of Object.entries(local)) {
    if (liveValues.has(value)) return `${key} in .env.local-stack is a value from the live .env. Run bun run local:start to rewrite it.`;
  }
  return null;
}

/**
 * The environment a local child process runs with: the shell's, minus every name in the live .env and every name that
 * could point at the live project, plus the local settings.
 */
export function localEnv(shell: Record<string, string | undefined>, local: Record<string, string>, live: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(shell)) {
    if (value !== undefined && !LIVE_ONLY.test(key) && !(key in live)) out[key] = value;
  }
  return { ...out, ...local };
}

/**
 * The environment for the Supabase command line itself. It reads the root .env on its own (an OPENAI_API_KEY there
 * reaches the local Studio container), but never replaces a variable that is already set: so every live name is set,
 * empty.
 */
export function cliEnv(shell: Record<string, string | undefined>, live: Record<string, string>): Record<string, string> {
  const blanks = Object.fromEntries(Object.keys(live).map((key) => [key, ""]));
  return { ...localEnv(shell, {}, live), ...blanks };
}
