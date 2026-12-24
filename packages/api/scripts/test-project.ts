// The hosted test project (4core-test). Every hosted suite runs here, never on the live project.
//
//   bun run test:rls                          run a suite (rls, functions, squad, fuel, ...) against the test project
//   bun run test-project -- db-push           apply this checkout's migrations to it (also auth-config, push-cron, seed)
//   bun run test-project -- functions-deploy  deploy this checkout's edge functions to it
//
// Settings come from .env.test (git-ignored), in this checkout or the main one. Every run is refused unless they name a
// project called 4core-test, its URL is that project's, and no value comes from the live .env. The child process gets
// none of the live .env: Bun is started with --env-file=.env.test, which replaces .env, and every live name is taken out
// of the environment it inherits.
import { envFile, readEnvFile, root } from "./env-files";
import { cliEnv } from "./local-guard";
import { HOSTED_SUITES, SETUP_SCRIPTS, TEST_ENV_FILE, projectNameProblem, testProjectEnv, testProjectProblem } from "./test-project-guard";

const live = readEnvFile(".env");

async function readTest(): Promise<{ file: string; test: Record<string, string> }> {
  const file = envFile(TEST_ENV_FILE);
  if (!file) throw new Error(`${TEST_ENV_FILE} is missing. See "Create the Supabase test project" in WAITING_FOR_YUSUF.md.`);
  const test = readEnvFile(TEST_ENV_FILE);
  const problem = testProjectProblem(test, live);
  if (problem) throw new Error(problem);
  // The project's name, from the Management API: a ref copied from the wrong project is refused here.
  if (!test["SUPABASE_ACCESS_TOKEN"]) throw new Error(`SUPABASE_ACCESS_TOKEN is missing from ${TEST_ENV_FILE}.`);
  const res = await fetch(`https://api.supabase.com/v1/projects/${test["SUPABASE_PROJECT_REF"]}`, {
    headers: { Authorization: `Bearer ${test["SUPABASE_ACCESS_TOKEN"]}` },
  });
  const nameProblem = projectNameProblem(res.ok ? ((await res.json()) as { name?: string }).name : undefined);
  if (nameProblem) throw new Error(nameProblem);
  return { file, test };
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
  if (name === "sim-user") env["SIM_USER_FILE"] = "apps/mobile/.env.sim-user-test";
  console.log(`${isTest ? `test:${name}` : name} against the test project`);
  process.exit(await run(["bun", `--env-file=${settings}`, file, ...args], env));
} else if (command === "functions-deploy") {
  const { test } = await readTest();
  // The Supabase command line reads the root .env by itself: every live name is set, empty, so it loads none.
  const env = { ...cliEnv(process.env, live), SUPABASE_ACCESS_TOKEN: test["SUPABASE_ACCESS_TOKEN"]! };
  console.log("Deploying this checkout's edge functions to the test project");
  process.exit(await run(["bunx", "supabase", "functions", "deploy", "--use-api", "--no-verify-jwt", `--remote=${test["SUPABASE_PROJECT_REF"]}`, ...args], env));
} else {
  console.log(`Usage: bun packages/api/scripts/test-project.ts test <${Object.keys(HOSTED_SUITES).join("|")}> | ${Object.keys(SETUP_SCRIPTS).join(" | ")} | functions-deploy`);
  process.exit(command ? 1 : 0);
}
