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
import {
  DEFAULTS_QUERY,
  GRANTS_QUERY,
  defaultKey,
  defaultStatements,
  differingObjects,
  fingerprint,
  grantKey,
  matchStatements,
  readOnly,
  readOnlyRows,
  testOnlyObjects,
  type DefaultRow,
  type GrantRow,
} from "./grants";
import {
  HOSTED_SUITES,
  SETUP_SCRIPTS,
  TEST_ENV_FILE,
  deployArgsProblem,
  guardedWrite,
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

/** Reads catalog metadata from live in a read-only transaction, and refuses the answer unless it proves it was. */
async function readLive<T>(text: string, token: string): Promise<T[]> {
  const ref = live["SUPABASE_PROJECT_REF"];
  if (!ref) throw new Error("The live .env has no SUPABASE_PROJECT_REF, so there is nothing to compare with.");
  return readOnlyRows<T>(await query(ref, token, readOnly(text)));
}

/** Runs statements on the test project in one transaction, after checking its name again just before. */
async function writeTest(test: Record<string, string>, statements: string[]): Promise<void> {
  const ref = test["SUPABASE_PROJECT_REF"]!, token = test["SUPABASE_ACCESS_TOKEN"]!;
  await guardedWrite(ref, live, (r) => projectName(r, token), async () => {
    await query(ref, token, `begin;\n${statements.join("\n")}\ncommit;`);
  });
}

/** The migrations applied on live and on the test project, as fingerprints. */
async function migrations(test: Record<string, string>) {
  const token = test["SUPABASE_ACCESS_TOKEN"]!;
  const versions = "select version from supabase_migrations.schema_migrations";
  const live = fingerprint((await readLive<{ version: string }>(versions, token)).map((r) => r.version));
  const mine = fingerprint((await query<{ version: string }>(test["SUPABASE_PROJECT_REF"]!, token, versions)).map((r) => r.version));
  return { live, test: mine, same: live.hash === mine.hash };
}

async function compareGrants(test: Record<string, string>): Promise<boolean> {
  const token = test["SUPABASE_ACCESS_TOKEN"]!;
  const [liveGrants, testGrants, liveDefaults, testDefaults] = await Promise.all([
    readLive<GrantRow>(GRANTS_QUERY, token),
    query<GrantRow>(test["SUPABASE_PROJECT_REF"]!, token, GRANTS_QUERY),
    readLive<DefaultRow>(DEFAULTS_QUERY, token),
    query<DefaultRow>(test["SUPABASE_PROJECT_REF"]!, token, DEFAULTS_QUERY),
  ]);
  // Privileges only compare fairly when both have the same migrations applied.
  const m = await migrations(test);
  console.log(`Migrations applied: live ${m.live.count}, test ${m.test.count}: ${m.same ? "same" : "different"}`);
  const a = fingerprint(liveGrants.map(grantKey)), b = fingerprint(testGrants.map(grantKey));
  const da = fingerprint(liveDefaults.map(defaultKey)), db = fingerprint(testDefaults.map(defaultKey));
  console.log(`Privileges: live ${a.count}, test ${b.count}: ${a.hash === b.hash ? "same" : "different"}`);
  const differ = differingObjects(liveGrants, testGrants);
  for (const name of differ.slice(0, 60)) console.log(`  differs: ${name}`);
  if (differ.length > 60) console.log(`  and ${differ.length - 60} more`);
  console.log(`Default privileges: live ${da.count}, test ${db.count}: ${da.hash === db.hash ? "same" : "different"}`);
  for (const key of da.keys.filter((k) => !db.keys.includes(k))) console.log(`  only on live: ${key}`);
  for (const key of db.keys.filter((k) => !da.keys.includes(k))) console.log(`  only on test: ${key}`);
  return a.hash === b.hash && da.hash === db.hash;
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
  const statements = defaultStatements(await readLive<DefaultRow>(DEFAULTS_QUERY, test["SUPABASE_ACCESS_TOKEN"]!));
  await writeTest(test, statements);
  console.log(`Default privileges on the test project set as live's (${statements.length} statements).`);
} else if (command === "match-grants") {
  const { test } = await readTest();
  const token = test["SUPABASE_ACCESS_TOKEN"]!;
  // Only when both have the same migrations: otherwise a newer migration's grants on a shared object would be undone.
  const m = await migrations(test);
  if (!m.same) throw new Error(`match-grants needs the same migrations on both (live ${m.live.count}, test ${m.test.count}). Refusing.`);
  const liveGrants = await readLive<GrantRow>(GRANTS_QUERY, token);
  const testGrants = await query<GrantRow>(test["SUPABASE_PROJECT_REF"]!, token, GRANTS_QUERY);
  // Objects only on the test project (migrations live has not had yet) are left exactly as their migrations made them.
  for (const name of testOnlyObjects(liveGrants, testGrants)) console.log(`  left as it is (not on live yet): ${name}`);
  const statements = matchStatements(liveGrants, testGrants);
  await writeTest(test, statements);
  console.log(`Privileges on the test project's objects set as live's (${statements.length} statements).`);
  process.exit((await compareGrants(test)) ? 0 : 1);
} else if (command === "compare-grants") {
  const { test } = await readTest();
  process.exit((await compareGrants(test)) ? 0 : 1);
} else {
  console.log(`Usage: bun packages/api/scripts/test-project.ts test <${Object.keys(HOSTED_SUITES).join("|")}> | ${Object.keys(SETUP_SCRIPTS).join(" | ")} | functions-deploy | bootstrap | match-grants | compare-grants`);
  process.exit(command ? 1 : 0);
}
