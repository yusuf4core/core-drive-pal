// The hosted test project (4core-test). Every hosted suite runs here, never on the live project.
//
//   bun run test:rls                          run a suite (rls, functions, squad, fuel, ...) against the test project
//   bun run test-project -- db-push           apply this checkout's migrations to it (also auth-config, push-cron, seed)
//   bun run test-project -- functions-deploy  deploy this checkout's edge functions to it
//   bun run test-project -- bootstrap         give it live's default privileges (before db-push on a new project)
//   bun run test-project -- match-grants      make privileges on its existing tables, sequences and routines equal live's
//   bun run test-project -- compare-grants    prove they match: counts, a hash, and the names of any that differ
//
// Live is only read, for catalog metadata (privileges, never member rows), inside a read-only transaction. Every step
// that writes checks the project's name through the Management API just before it writes.
//
// Settings come from .env.test (git-ignored), in this checkout or the main one. Every run is refused unless they name a
// project called 4core-test, its URL is that project's, and no value comes from the live .env. The child process gets
// none of the live .env: Bun is started with --env-file=.env.test, which replaces .env, and every live name is taken out
// of the environment it inherits.
import { envFile, readEnvFile, root } from "./env-files";
import { cliEnv } from "./local-guard";
import { bootstrap, compareGrants, matchGrants, type Api, type Projects } from "./test-project-steps";
import {
  HOSTED_SUITES,
  SETUP_SCRIPTS,
  TEST_ENV_FILE,
  deployArgsProblem,
  projectNameProblem,
  readSettings,
  testProjectEnv,
  testProjectProblem,
} from "./test-project-guard";

const settings = readSettings(readEnvFile);
const live = settings.live;
const API = "https://api.supabase.com/v1/projects";

async function projectName(ref: string, token: string): Promise<string | undefined> {
  const res = await fetch(`${API}/${ref}`, { headers: { Authorization: `Bearer ${token}` } });
  return res.ok ? ((await res.json()) as { name?: string }).name : undefined;
}

async function query<T>(ref: string, token: string, text: string): Promise<T[]> {
  const res = await fetch(`${API}/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: text }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Query failed with ${res.status}: ${body.slice(0, 500)}`);
  return JSON.parse(body) as T[];
}

async function readTest(): Promise<{ file: string; test: Record<string, string> }> {
  const file = envFile(TEST_ENV_FILE);
  if (!file) throw new Error(`${TEST_ENV_FILE} is missing. See "Create the Supabase test project" in WAITING_FOR_YUSUF.md.`);
  const test = settings.test;
  const problem = testProjectProblem(test, live);
  if (problem) throw new Error(problem);
  // The project's name, from the Management API: a ref copied from the wrong project is refused here.
  if (!test["SUPABASE_ACCESS_TOKEN"]) throw new Error(`SUPABASE_ACCESS_TOKEN is missing from ${TEST_ENV_FILE}.`);
  const nameProblem = projectNameProblem(await projectName(test["SUPABASE_PROJECT_REF"]!, test["SUPABASE_ACCESS_TOKEN"]));
  if (nameProblem) throw new Error(nameProblem);
  return { file, test };
}

/** The Management API, with the account token, for the privilege steps. */
function api(token: string): Api {
  return { query: (ref, text) => query(ref, token, text), projectName: (ref) => projectName(ref, token) };
}

function projects(test: Record<string, string>): Projects {
  return { testRef: test["SUPABASE_PROJECT_REF"]!, live };
}

async function run(cmd: string[], env: Record<string, string>): Promise<number> {
  return Bun.spawn(cmd, { cwd: root, env, stdio: ["inherit", "inherit", "inherit"] }).exited;
}

const [command, ...args] = process.argv.slice(2);

if (command === "test" || (command && command in SETUP_SCRIPTS)) {
  const isTest = command === "test";
  const name = isTest ? args.shift() : command;
  const file = isTest ? HOSTED_SUITES[name ?? ""] : SETUP_SCRIPTS[command];
  if (!file) throw new Error(`No hosted suite called ${name}. Try: ${Object.keys(HOSTED_SUITES).join(", ")}.`);
  const { file: settings, test } = await readTest();
  const env = testProjectEnv(process.env, test, live);
  // The simulator member's sign-in details stay apart from any made on another back end.
  if (name === "sim-user" || name === "sim-engine") env["SIM_USER_FILE"] = "apps/mobile/.env.sim-user-test";
  console.log(`${isTest ? `test:${name}` : name} against the test project`);
  process.exit(await run(["bun", `--env-file=${settings}`, file, ...args], env));
} else if (command === "functions-deploy") {
  const problem = deployArgsProblem(args);
  if (problem) throw new Error(problem);
  const { test } = await readTest();
  // The Supabase command line reads the root .env by itself: every live name is set, empty, so it loads none.
  const env = { ...cliEnv(process.env, live), SUPABASE_ACCESS_TOKEN: test["SUPABASE_ACCESS_TOKEN"]! };
  console.log("Deploying this checkout's edge functions to the test project");
  process.exit(await run(["bunx", "supabase", "functions", "deploy", "--use-api", "--no-verify-jwt", `--remote=${test["SUPABASE_PROJECT_REF"]}`, ...args], env));
} else if (command === "bootstrap") {
  const { test } = await readTest();
  const count = await bootstrap(api(test["SUPABASE_ACCESS_TOKEN"]!), projects(test));
  console.log(`Default privileges on the test project set as live's (${count} statements).`);
} else if (command === "match-grants") {
  const { test } = await readTest();
  const count = await matchGrants(api(test["SUPABASE_ACCESS_TOKEN"]!), projects(test), console.log);
  console.log(`Privileges on the test project's objects set as live's (${count} statements).`);
  process.exit((await compareGrants(api(test["SUPABASE_ACCESS_TOKEN"]!), projects(test), console.log)) ? 0 : 1);
} else if (command === "compare-grants") {
  const { test } = await readTest();
  process.exit((await compareGrants(api(test["SUPABASE_ACCESS_TOKEN"]!), projects(test), console.log)) ? 0 : 1);
} else {
  console.log(`Usage: bun packages/api/scripts/test-project.ts test <${Object.keys(HOSTED_SUITES).join("|")}> | ${Object.keys(SETUP_SCRIPTS).join(" | ")} | functions-deploy | bootstrap | match-grants | compare-grants`);
  process.exit(command ? 1 : 0);
}
