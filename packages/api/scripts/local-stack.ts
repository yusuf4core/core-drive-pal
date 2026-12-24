// The local Supabase stack (Docker), for testing a branch's migrations and functions without touching the live project.
//
//   bun run local:start                 start the stack, apply this branch's migrations from scratch, write .env.local-stack
//   bun run local:test -- rls           run test:rls (or functions, squad, fuel, ...) against the stack
//   bun run functions:local-stack       serve this branch's edge functions against the stack (for local:test -- functions)
//   bun run local:stop                  stop the stack (its data is kept until the next local:start)
//
// Every run here is refused unless .env.local-stack points at this machine and shares no value with the live .env. The
// child process gets none of the live .env: Bun is started with --env-file=.env.local-stack, which replaces .env, and
// every live name is taken out of the environment it inherits.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { cliEnv, isLocalUrl, localEnv, localStackProblem, parseEnv } from "./local-guard";
import { HOSTED_SUITES } from "./test-project-guard";

const root = resolve(import.meta.dir, "../../..");
const LOCAL_FILE = resolve(root, ".env.local-stack");
const live = existsSync(resolve(root, ".env")) ? parseEnv(readFileSync(resolve(root, ".env"), "utf8")) : {};
// Docker Desktop puts its command line here; a shell that started before it was installed may not have it on PATH.
const PATH = [`${process.env["HOME"]}/.docker/bin`, process.env["PATH"]].join(":");

/** For the Supabase command line: nothing from the live .env, which it would otherwise read by itself. */
function shell(): Record<string, string> {
  return cliEnv({ ...process.env, PATH }, live);
}

async function sh(cmd: string[], env = shell()): Promise<number> {
  const child = Bun.spawn(cmd, { cwd: root, env, stdio: ["inherit", "inherit", "inherit"] });
  return child.exited;
}

function readLocal(): Record<string, string> {
  if (!existsSync(LOCAL_FILE)) throw new Error(".env.local-stack is missing. Run bun run local:start first.");
  const local = parseEnv(readFileSync(LOCAL_FILE, "utf8"));
  const problem = localStackProblem(local, live);
  if (problem) throw new Error(problem);
  return local;
}

async function writeLocal() {
  const out = Bun.spawnSync(["bunx", "supabase", "status", "-o", "env"], { cwd: root, env: shell() });
  if (out.exitCode !== 0) throw new Error(`supabase status failed:\n${out.stderr.toString()}`);
  const status = parseEnv(out.stdout.toString());
  const local: Record<string, string> = {
    SUPABASE_URL: status["API_URL"] ?? "",
    SUPABASE_PUBLISHABLE_KEY: status["PUBLISHABLE_KEY"] ?? status["ANON_KEY"] ?? "",
    SUPABASE_SECRET_KEY: status["SECRET_KEY"] ?? status["SERVICE_ROLE_KEY"] ?? "",
    SUPABASE_DB_URL: status["DB_URL"] ?? "",
    // The push sender's own check, for the local stack only.
    PUSH_SEND_SECRET: `local-${crypto.randomUUID()}`,
    // The revenuecat webhook's Authorization value, for the local stack only (the live one is the owner's to choose).
    REVENUECAT_WEBHOOK_AUTH: `local-${crypto.randomUUID()}`,
    // The webhook applies store test purchases (SANDBOX) only with this; the local tests send them.
    REVENUECAT_SANDBOX: "allow",
    // The Strava sweep's own check, and a made-up subscription id for the webhook's subscription check: local only.
    STRAVA_SWEEP_SECRET: `local-${crypto.randomUUID()}`,
    STRAVA_SUBSCRIPTION_ID: String(900_000_000 + Math.floor(Math.random() * 99_999_999)),
  };
  const problem = localStackProblem(local, live);
  if (problem) throw new Error(problem);
  const text = [
    "# Written by bun run local:start from supabase status. The local Docker stack only: never live values.",
    ...Object.entries(local).map(([k, v]) => `${k}=${v}`),
    "",
  ].join("\n");
  writeFileSync(LOCAL_FILE, text, { mode: 0o600 });
  console.log(`Local stack at ${local["SUPABASE_URL"]}. Settings in .env.local-stack (git-ignored).`);
}

/** The file a hosted suite runs, such as packages/api/tests/rls.ts for rls. */
function testFile(name: string): string {
  const file = HOSTED_SUITES[name];
  if (!file) throw new Error(`No hosted suite called ${name}. Try: ${Object.keys(HOSTED_SUITES).join(", ")}.`);
  return file;
}

const [command, ...args] = process.argv.slice(2);

if (command === "start") {
  if ((await sh(["bunx", "supabase", "start"])) !== 0) process.exit(1);
  // From scratch every time, so the run proves this branch's migrations apply in order to an empty database.
  if ((await sh(["bunx", "supabase", "db", "reset", "--local", "--no-seed"])) !== 0) process.exit(1);
  await writeLocal();
} else if (command === "env") {
  await writeLocal();
} else if (command === "stop") {
  process.exit(await sh(["bunx", "supabase", "stop"]));
} else if (command === "test") {
  const local = readLocal();
  const [name, ...rest] = args;
  if (!name) throw new Error("Which test? For example: bun run local:test -- rls");
  const env = localEnv({ ...process.env, PATH }, { ...local, FUNCTIONS: "local" }, live);
  console.log(`test:${name} against the local stack at ${local["SUPABASE_URL"]}`);
  process.exit(await sh(["bun", `--env-file=${LOCAL_FILE}`, testFile(name), ...rest], env));
} else if (command === "functions") {
  const local = readLocal();
  // Public share links are switched on here so the tests can reach them (PUBLIC_SHARE_LINKS, off unless set).
  const env = localEnv({ ...process.env, PATH }, { ...local, SUPABASE_SERVICE_ROLE_KEY: local["SUPABASE_SECRET_KEY"]!, SUPABASE_ANON_KEY: local["SUPABASE_PUBLISHABLE_KEY"]!, PUBLIC_SHARE_LINKS: "on" }, live);
  if (!isLocalUrl(env["SUPABASE_URL"])) throw new Error("Refusing to serve functions against a back end that is not on this machine.");
  console.log(`Serving this branch's edge functions against the local stack at ${local["SUPABASE_URL"]}`);
  process.exit(await sh(["deno", "run", "--allow-net", "--allow-env", "--allow-read", "--config", "supabase/functions-local/deno.json", "supabase/functions-local/serve.ts", ...args], env));
} else {
  console.log("Usage: bun packages/api/scripts/local-stack.ts start | env | stop | test <name> | functions");
  process.exit(command ? 1 : 0);
}
