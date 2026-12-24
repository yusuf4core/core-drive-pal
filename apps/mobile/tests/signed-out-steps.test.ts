// What a sign-out and an account deletion clear on the phone (src/lib/signed-out-steps.ts), with recorders passed in.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { forgetOldSpotify, OLD_SPOTIFY_KEY } from "../src/lib/signed-out-steps";

const src = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");

describe("a Spotify sign-in an older build kept", () => {
  it("is the key the old Spotify player wrote", () => expect(OLD_SPOTIFY_KEY).toBe("fourcore.spotify"));

  it("is removed", async () => {
    const removed: string[] = [];
    await forgetOldSpotify(async (key) => void removed.push(key));
    expect(removed).toEqual(["fourcore.spotify"]);
  });

  it("never stops a sign-out when the storage refuses, or throws at once", async () => {
    await expect(forgetOldSpotify(async () => Promise.reject(new Error("storage")))).resolves.toBeUndefined();
    await expect(forgetOldSpotify(() => { throw new Error("storage"); })).resolves.toBeUndefined();
  });

  it("goes on every sign-out and on account deletion", () => {
    expect(src("lib/auth.tsx")).toContain("forgetOldSpotify((key) => secureStorage.removeItem(key))");
    expect(src("app/settings/account.tsx")).toContain("await forgetOldSpotify((key) => secureStorage.removeItem(key));");
  });
});
