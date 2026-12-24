import { describe, expect, it } from "bun:test";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  HOSTED_SUITES,
  LOCAL_ONLY_TEST_SCRIPTS,
  TEST_ENV_FILE,
  deployArgsProblem,
  guardedWrite,
  readSettings,
  targetProblem,
  projectNameProblem,
  refOf,
  testProjectEnv,
  testProjectProblem,
} from "../scripts/test-project-guard";

const live = {
  SUPABASE_PROJECT_REF: "livelivelivelivelive",
  SUPABASE_URL: "https://livelivelivelivelive.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_live_value_123",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_live_value_123",
  SUPABASE_ACCESS_TOKEN: "sbp_account_token_value",
  OPENAI_API_KEY: "sk-live-openai-value",
  SOMETHING_ELSE: "a-live-only-setting",
};
const test = {
  SUPABASE_PROJECT_REF: "testtesttesttesttest",
  SUPABASE_URL: "https://testtesttesttesttest.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_test_value_123",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value_123",
  SUPABASE_ACCESS_TOKEN: live.SUPABASE_ACCESS_TOKEN,
  SEED_EMAIL: "demo-1234@example.com",
};

describe("test project guard", () => {
  it("reads the ref from a hosted URL only", () => {
    expect(refOf(test.SUPABASE_URL)).toBe("testtesttesttesttest");
    expect(refOf("http://testtesttesttesttest.supabase.co")).toBeNull();
    expect(refOf("https://testtesttesttesttest.supabase.co.example.com")).toBeNull();
    expect(refOf("http://127.0.0.1:54321")).toBeNull();
    expect(refOf(undefined)).toBeNull();
    expect(refOf("not a url")).toBeNull();
  });

  it("lets the test project run, sharing only the account-wide access token", () => {
    expect(testProjectProblem(test, live)).toBeNull();
  });

  it("refuses the live project, a mismatched URL, a missing key or any other live value", () => {
    expect(testProjectProblem({ ...test, SUPABASE_PROJECT_REF: live.SUPABASE_PROJECT_REF, SUPABASE_URL: live.SUPABASE_URL }, live)).toMatch(/live project/);
    expect(testProjectProblem({ ...test, SUPABASE_URL: live.SUPABASE_URL }, live)).toMatch(/not the URL/);
    expect(testProjectProblem({ ...test, SUPABASE_URL: "http://127.0.0.1:54321" }, live)).toMatch(/not the URL/);
    expect(testProjectProblem({ ...test, SUPABASE_SECRET_KEY: "" }, live)).toMatch(/missing/);
    expect(testProjectProblem({ ...test, SUPABASE_SECRET_KEY: live.SUPABASE_SECRET_KEY }, live)).toMatch(/live \.env/);
    expect(testProjectProblem({ ...test, SEED_EMAIL: live.SOMETHING_ELSE }, live)).toMatch(/live \.env/);
    // The live ref is still known when the live .env has only its URL.
    const { SUPABASE_PROJECT_REF: _, ...liveByUrl } = live;
    expect(testProjectProblem({ ...test, SUPABASE_PROJECT_REF: live.SUPABASE_PROJECT_REF, SUPABASE_URL: live.SUPABASE_URL }, liveByUrl)).toMatch(/live project/);
  });

  it("checks the project's name", () => {
    expect(projectNameProblem("4core-test")).toBeNull();
    expect(projectNameProblem("core-drive-pal")).toMatch(/not named 4core-test/);
    expect(projectNameProblem(undefined)).toMatch(/not named/);
  });

  it("hands the child process nothing from the live .env but the shared access token", () => {
    const shell = { PATH: "/usr/bin", HOME: "/home/me", ...live, EXPO_ACCESS_TOKEN: "x", RESEND_API_KEY: "y", STRAVA_CLIENT_SECRET: "z" };
    const env = testProjectEnv(shell, { ...test, NOT_A_TEST_KEY: "dropped" }, live);
    expect(env).toEqual({ PATH: "/usr/bin", HOME: "/home/me", ...test });
    for (const [key, value] of Object.entries(live)) {
      if (key !== "SUPABASE_ACCESS_TOKEN") expect(Object.values(env)).not.toContain(value);
    }
  });

  it("stops a suite started by hand with live settings", () => {
    expect(targetProblem(live, test, live)).toMatch(/live project/);
    expect(targetProblem({ SUPABASE_URL: live.SUPABASE_URL }, test, live)).toMatch(/live project/);
    expect(targetProblem({ ...test, SUPABASE_SECRET_KEY: live.SUPABASE_SECRET_KEY }, test, live)).toMatch(/SUPABASE_SECRET_KEY/);
    expect(targetProblem({ ...test, SUPABASE_PROJECT_REF: live.SUPABASE_PROJECT_REF }, test, live)).toMatch(/live project/);
  });

  it("refuses a hosted URL it cannot show to be the test project, even with no settings files at all", () => {
    // No .env and no .env.test: a live URL and keys exported in the shell are still refused.
    expect(targetProblem({ SUPABASE_URL: live.SUPABASE_URL, SUPABASE_SECRET_KEY: live.SUPABASE_SECRET_KEY }, {}, {})).toMatch(/cannot be read/);
    // Some other hosted project, or anything that is not this machine or a Supabase project.
    expect(targetProblem({ SUPABASE_URL: "https://otherotherotherother.supabase.co" }, test, live)).toMatch(/not the test project/);
    expect(targetProblem({ SUPABASE_URL: "https://otherotherotherother.supabase.co" }, test, {})).toMatch(/not the test project/);
    expect(targetProblem({ SUPABASE_URL: "https://api.example.com" }, test, live)).toMatch(/neither this machine/);
    expect(targetProblem({ SUPABASE_URL: "http://testtesttesttesttest.supabase.co" }, test, live)).toMatch(/neither this machine/);
    // A .env.test whose URL and ref disagree proves nothing.
    expect(targetProblem({ SUPABASE_URL: test.SUPABASE_URL }, { ...test, SUPABASE_URL: "https://otherotherotherother.supabase.co" }, live)).toMatch(/does not name one project/);
    // A .env.test that names the live project.
    const liveAsTest = { SUPABASE_PROJECT_REF: live.SUPABASE_PROJECT_REF, SUPABASE_URL: live.SUPABASE_URL };
    expect(targetProblem({ SUPABASE_URL: live.SUPABASE_URL }, liveAsTest, {})).toBeNull(); // nothing to compare with: the runner's name check covers this
    expect(targetProblem({ SUPABASE_URL: live.SUPABASE_URL }, liveAsTest, live)).toMatch(/live project/);
    expect(targetProblem({ SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_PROJECT_REF: "otherotherotherother" }, test, live)).toMatch(/SUPABASE_PROJECT_REF/);
  });

  it("lets the test project and the local stack through", () => {
    expect(targetProblem(test, test, live)).toBeNull();
    expect(targetProblem(test, test, {})).toBeNull();
    expect(targetProblem({ SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_SECRET_KEY: "sb_secret_local" }, test, live)).toBeNull();
    expect(targetProblem({ SUPABASE_URL: "http://localhost:54321" }, {}, {})).toBeNull();
    expect(targetProblem({}, {}, {})).toBeNull();
  });

  it("reads .env.test as the test settings and .env only as live", () => {
    const files: Record<string, Record<string, string>> = { ".env": live, ".env.test": test };
    const read = (f: string) => files[f] ?? {};
    expect(TEST_ENV_FILE).toBe(".env.test");
    expect(readSettings(read)).toEqual({ test, live });
  });

  it("checks the name just before a write, and writes nothing when it is wrong or live", async () => {
    let writes = 0;
    const write = async () => void writes++;
    await guardedWrite(test.SUPABASE_PROJECT_REF, live, async () => "4core-test", write);
    expect(writes).toBe(1);
    await expect(guardedWrite(test.SUPABASE_PROJECT_REF, live, async () => "core-drive-pal", write)).rejects.toThrow(/not named 4core-test/);
    await expect(guardedWrite(test.SUPABASE_PROJECT_REF, live, async () => undefined, write)).rejects.toThrow(/not named/);
    await expect(guardedWrite(live.SUPABASE_PROJECT_REF, live, async () => "4core-test", write)).rejects.toThrow(/live project/);
    await expect(guardedWrite(undefined, live, async () => "4core-test", write)).rejects.toThrow(/No project ref/);
    expect(writes).toBe(1);
  });

  it("refuses functions-deploy flags that would pick another target", () => {
    expect(deployArgsProblem(["--yes"])).toBeNull();
    expect(deployArgsProblem(["coach", "--yes"])).toBeNull();
    for (const flag of ["--remote=abc", "--remote", "--project-ref=abc", "--project-ref", "--linked", "--local", "--db-url=x"]) {
      expect(deployArgsProblem(["coach", flag]), flag).toMatch(/not allowed/);
    }
  });

  it("sends every test: script through the runner, unless it is listed as local only", () => {
    const scripts = (JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> }).scripts;
    const testScripts = Object.keys(scripts).filter((s) => s.startsWith("test:"));
    expect(testScripts.length).toBeGreaterThan(0);
    for (const script of testScripts) {
      const name = script.slice("test:".length);
      if (name in LOCAL_ONLY_TEST_SCRIPTS) continue;
      expect(name in HOSTED_SUITES, `${script} is neither a hosted suite nor listed as local only`).toBe(true);
      expect(scripts[script], script).toBe(`bun packages/api/scripts/test-project.ts test ${name}`);
    }
    for (const name of Object.keys(HOSTED_SUITES)) expect(scripts[`test:${name}`], name).toBeDefined();
  });

  it("stops a suite for real: not-live exits before anything else runs", () => {
    // A copy of the guard in a folder of its own, beside made-up settings files: the real ones are never opened.
    const root = mkdtempSync(join(tmpdir(), "not-live-"));
    const scripts = join(root, "packages/api/scripts");
    mkdirSync(scripts, { recursive: true });
    for (const file of ["not-live.ts", "env-files.ts", "test-project-guard.ts", "local-guard.ts"]) {
      copyFileSync(new URL(`../scripts/${file}`, import.meta.url), join(scripts, file));
    }
    const dotenv = (pairs: Record<string, string>) => Object.entries(pairs).map(([k, v]) => `${k}=${v}`).join("\n");
    writeFileSync(join(root, ".env"), dotenv(live));
    writeFileSync(join(root, ".env.test"), dotenv(test));
    const elsewhere = mkdtempSync(join(tmpdir(), "not-live-cwd-"));
    const run = (url: string) =>
      Bun.spawnSync(["bun", "-e", `await import(${JSON.stringify(join(scripts, "not-live.ts"))}); console.log("REACHED")`], {
        cwd: elsewhere,
        env: { PATH: process.env["PATH"] ?? "", HOME: process.env["HOME"] ?? "", SUPABASE_URL: url },
      });
    try {
      for (const url of [live.SUPABASE_URL, "https://otherotherotherother.supabase.co"]) {
        const refused = run(url);
        expect(refused.exitCode, url).toBe(1);
        expect(refused.stdout.toString()).not.toContain("REACHED");
      }
      for (const url of [test.SUPABASE_URL, "http://127.0.0.1:54321"]) {
        const allowed = run(url);
        expect(allowed.exitCode, url).toBe(0);
        expect(allowed.stdout.toString()).toContain("REACHED");
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(elsewhere, { recursive: true, force: true });
    }
  });

  it("makes every hosted suite refuse live settings before anything else", () => {
    for (const file of Object.values(HOSTED_SUITES)) {
      const text = readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8");
      const firstImport = text.split("\n").find((line) => line.startsWith("import "));
      expect(firstImport, file).toMatch(/^import "\.\.?\/(scripts\/)?not-live";$/);
    }
  });
});
