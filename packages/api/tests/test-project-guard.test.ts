import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import {
  HOSTED_SUITES,
  liveTargetProblem,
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
    expect(liveTargetProblem(live, live)).toMatch(/live project/);
    expect(liveTargetProblem({ SUPABASE_URL: live.SUPABASE_URL }, live)).toMatch(/live project/);
    expect(liveTargetProblem({ ...test, SUPABASE_SECRET_KEY: live.SUPABASE_SECRET_KEY }, live)).toMatch(/SUPABASE_SECRET_KEY/);
    expect(liveTargetProblem({ ...test, SUPABASE_PROJECT_REF: live.SUPABASE_PROJECT_REF }, live)).toMatch(/live project/);
  });

  it("lets the test project and the local stack through", () => {
    expect(liveTargetProblem(test, live)).toBeNull();
    expect(liveTargetProblem({ SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_SECRET_KEY: "sb_secret_local" }, live)).toBeNull();
    expect(liveTargetProblem(test, {})).toBeNull();
  });

  it("runs every hosted test script through the guard", () => {
    const scripts = (JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> }).scripts;
    for (const name of Object.keys(HOSTED_SUITES)) {
      expect(scripts[`test:${name}`]).toBe(`bun packages/api/scripts/test-project.ts test ${name}`);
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
