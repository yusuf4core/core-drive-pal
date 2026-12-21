import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { cliEnv, isLocalUrl, localEnv, localStackProblem, parseEnv } from "../scripts/local-guard";

const live = {
  SUPABASE_URL: "https://abcdefghijklmnop.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_live_value_123",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_live_value_123",
  SUPABASE_ACCESS_TOKEN: "sbp_live_token_value",
  OPENAI_API_KEY: "sk-live-openai-value",
  SOMETHING_ELSE: "a-live-only-setting",
};
const local = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_value",
  SUPABASE_SECRET_KEY: "sb_secret_local_value",
  SUPABASE_DB_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
};

describe("local stack guard", () => {
  it("knows this machine from anywhere else", () => {
    expect(isLocalUrl("http://127.0.0.1:54321")).toBe(true);
    expect(isLocalUrl("http://localhost:54321")).toBe(true);
    expect(isLocalUrl("https://abcdefghijklmnop.supabase.co")).toBe(false);
    expect(isLocalUrl("http://127.0.0.1.example.com")).toBe(false);
    expect(isLocalUrl(undefined)).toBe(false);
    expect(isLocalUrl("not a url")).toBe(false);
  });

  it("lets a local stack run", () => {
    expect(localStackProblem(local, live)).toBeNull();
  });

  it("refuses the live URL, a missing key, a remote database or any live value", () => {
    expect(localStackProblem({ ...local, SUPABASE_URL: live.SUPABASE_URL }, live)).toMatch(/not this machine/);
    expect(localStackProblem({ ...local, SUPABASE_SECRET_KEY: "" }, live)).toMatch(/missing/);
    expect(localStackProblem({ ...local, SUPABASE_DB_URL: "postgresql://postgres:x@db.abcdefghijklmnop.supabase.co:5432/postgres" }, live)).toMatch(/not on this machine/);
    expect(localStackProblem({ ...local, SUPABASE_SECRET_KEY: live.SUPABASE_SECRET_KEY }, live)).toMatch(/live \.env/);
    expect(localStackProblem({ ...local, PUSH_SEND_SECRET: live.OPENAI_API_KEY }, live)).toMatch(/live \.env/);
  });

  it("hands the child process nothing from the live .env", () => {
    const shell = { PATH: "/usr/bin", HOME: "/home/me", ...live, EXPO_ACCESS_TOKEN: "x", RESEND_API_KEY: "y" };
    const env = localEnv(shell, local, live);
    expect(env).toEqual({ PATH: "/usr/bin", HOME: "/home/me", ...local });
    for (const value of Object.values(live)) expect(Object.values(env)).not.toContain(value);
  });

  it("leaves the Supabase command line no live value to load from .env", () => {
    const env = cliEnv({ PATH: "/usr/bin", ...live }, live);
    for (const key of Object.keys(live)) expect(env[key]).toBe("");
    expect(env["PATH"]).toBe("/usr/bin");
  });

  it("reads dotenv text", () => {
    expect(parseEnv("# note\nA=1\nexport B=\"two\"\n\nC='three'\nbroken\n")).toEqual({ A: "1", B: "two", C: "three" });
  });

  it("keeps the settings file git-ignored", () => {
    const ignore = readFileSync(new URL("../../../.gitignore", import.meta.url), "utf8");
    expect(ignore).toMatch(/^\.env\*$/m);
  });
});
