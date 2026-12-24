// The Strava and Google Health connect return is read by readConnectReturn in core (tested there), so a bad setup
// link is undefined and "Set up Google Health" falls back to the real sign-up page.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "../src");

describe("connect return", () => {
  test("connections.ts reads the answer only through readConnectReturn", () => {
    const src = readFileSync(join(SRC, "data/connections.ts"), "utf8");
    expect(src).toContain('import { readConnectReturn } from "@4core/core/connect-return";');
    expect(src).toContain("const back = readConnectReturn(answer.url);");
    expect(src).toContain("return { result: back.result as ConnectResult, setupUrl: back.setupUrl };");
    expect(src).not.toContain("queryOf");
  });

  test("the setup button still falls back to the sign-up page when there is no link", () => {
    const src = readFileSync(join(SRC, "app/settings/connected.tsx"), "utf8");
    expect(src).toContain('Linking.openURL(setupUrl ?? "https://fitbit.google.com/auth/signup")');
  });
});
