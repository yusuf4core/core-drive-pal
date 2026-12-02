import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const SERVER_ENTRY = join(ROOT, "dist/server/index.mjs");
const SSR_DIR = join(ROOT, "dist/server/_ssr");
const LIBS_DIR = join(ROOT, "dist/server/_libs");

const ROUTES = [
  "/",
  "/today",
  "/onboarding",
  "/train",
  "/squad",
  "/profile",
  "/intake",
  "/coach",
  "/rewards",
  "/offers",
  "/library",
  "/wrapped",
  "/streak",
  "/scan",
  "/w/demo",
  "/invite/sam",
  "/group/sam",
  "/badge/demo",
  "/leader/demo",
  "/exercise/barbell-bench-press",
  "/workout/1",
  "/cardio/1",
  "/share/1",
  "/claim/10",
  "/chat/demo",
];

function ensureBuilt() {
  if (!existsSync(SERVER_ENTRY)) {
    execSync("bun run build", { cwd: ROOT, stdio: "inherit" });
  }
}

describe("production SSR server render", () => {
  it("excludes browser-only libraries from the SSR worker bundle and avoids global-scope randomness", async () => {
    ensureBuilt();
    const libFiles = existsSync(LIBS_DIR) ? readdirSync(LIBS_DIR) : [];
    expect(libFiles.some((f) => /transformers|leaflet/i.test(f))).toBe(false);

    const origRandom = Math.random;
    const origGetRandomValues = crypto.getRandomValues.bind(crypto);
    const origRandomUUID = crypto.randomUUID.bind(crypto);
    Math.random = () => {
      throw new Error("Disallowed operation called within global scope (Math.random)");
    };
    crypto.getRandomValues = () => {
      throw new Error("Disallowed operation called within global scope (crypto.getRandomValues)");
    };
    crypto.randomUUID = () => {
      throw new Error("Disallowed operation called within global scope (crypto.randomUUID)");
    };

    try {
      await import(`${SERVER_ENTRY}?ssr-global-check=${Date.now()}`);
      for (const file of readdirSync(SSR_DIR)) {
        if (file.endsWith(".mjs")) {
          await import(join(SSR_DIR, file));
        }
      }
    } finally {
      Math.random = origRandom;
      crypto.getRandomValues = origGetRandomValues;
      crypto.randomUUID = origRandomUUID;
    }
  }, 60_000);

  it("renders every route with HTTP 200 and no error page", async () => {
    ensureBuilt();
    const mod = await import(SERVER_ENTRY);
    const handler = mod.default ?? mod;
    const ctx = { waitUntil() {}, passThroughOnException() {} };

    for (const path of ROUTES) {
      const res = await handler.fetch(new Request(`http://localhost${path}`), {}, ctx);
      const html = await res.text();
      expect(res.status, `GET ${path} returned ${res.status}`).toBe(200);
      expect(html, `GET ${path} returned error page`).not.toContain("This page didn't load");
      expect(html, `GET ${path} missing <html`).toContain("<html");
    }
  }, 60_000);
});