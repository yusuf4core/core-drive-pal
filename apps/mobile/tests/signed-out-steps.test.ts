// What a sign-out and an account deletion clear on the phone (src/lib/signed-out-steps.ts), with recorders passed in.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clearOnSignOut, forgetOldSpotify, OLD_SPOTIFY_KEY, type SignedOutSteps } from "../src/lib/signed-out-steps";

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

describe("a sign-out clears everything, whatever one step does", () => {
  const recorder = (calls: string[], over: Partial<SignedOutSteps> = {}): SignedOutSteps => ({
    clearExportFiles: () => void calls.push("exports"),
    clearArtwork: () => void calls.push("artwork"),
    leaveSessions: async () => void calls.push("sessions"),
    forgetOldSpotify: async () => void calls.push("spotify"),
    clearDelivered: async () => void calls.push("delivered"),
    ...over,
  });

  const settle = () => new Promise((r) => setTimeout(r, 0));

  it("runs every step in order", async () => {
    const calls: string[] = [];
    clearOnSignOut(recorder(calls));
    await settle();
    expect(calls).toEqual(["exports", "artwork", "sessions", "spotify", "delivered"]);
  });

  it("clears delivered notifications only once the sessions have ended (the rest alert cancelled)", async () => {
    const calls: string[] = [];
    let end: () => void = () => undefined;
    clearOnSignOut(recorder(calls, { leaveSessions: () => new Promise<void>((r) => { calls.push("sessions"); end = () => { calls.push("sessions ended"); r(); }; }) }));
    await settle();
    expect(calls).toEqual(["exports", "artwork", "sessions", "spotify"]);
    end();
    await settle();
    expect(calls).toEqual(["exports", "artwork", "sessions", "spotify", "sessions ended", "delivered"]);
  });

  it("still leaves the sessions and does not throw when clearing the cover picture throws", async () => {
    const calls: string[] = [];
    expect(() => clearOnSignOut(recorder(calls, { clearArtwork: () => { throw new Error("native"); } }))).not.toThrow();
    await settle();
    expect(calls).toEqual(["exports", "sessions", "spotify", "delivered"]);
  });

  it("swallows a step that rejects", async () => {
    const calls: string[] = [];
    clearOnSignOut(recorder(calls, { leaveSessions: () => Promise.reject(new Error("gps")) }));
    await settle();
    expect(calls).toEqual(["exports", "artwork", "spotify", "delivered"]);
  });

  it("is how lib/auth.tsx clears on SIGNED_OUT, before the cache and the session", () => {
    const auth = src("lib/auth.tsx");
    expect(auth).toContain("clearArtwork: () => MediaControls?.clearArtwork()");
    expect(auth).not.toMatch(/^\s*MediaControls\?\.clearArtwork\(\);/m);
    expect(auth.indexOf("clearOnSignOut({")).toBeLessThan(auth.indexOf("void clearQueryCache()"));
  });

  it("clears notifications already delivered (a “Rest over” alert names the exercise), and a refusal stops nothing", async () => {
    expect(src("lib/auth.tsx")).toContain("clearDelivered: () => Notifications.dismissAllNotificationsAsync()");
    const calls: string[] = [];
    clearOnSignOut(recorder(calls, { clearDelivered: () => Promise.reject(new Error("notifications")) }));
    await settle();
    expect(calls).toEqual(["exports", "artwork", "sessions", "spotify"]);
  });
});
