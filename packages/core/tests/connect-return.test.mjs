// The Strava and Google Health connect page sends the member back with a result (and, for not_linked, a setup link).
// Every well-formed answer reads as it did on main; an empty or malformed one reads as "error", and a bad setup link
// is undefined so the screen's own fallback opens.
import { describe, expect, it } from "bun:test";
import { connectQuery, readConnectReturn } from "../src/connect-return.ts";
import { GOOGLE_HEALTH_SETUP_URL } from "../src/activity-sources.ts";

// Main's reading, kept here word for word, to compare well-formed answers against.
function mainRead(url) {
  const q = url.split("?")[1]?.split("#")[0] ?? "";
  const back = Object.fromEntries(q.split("&").filter(Boolean).map((p) => p.split("=").map((x) => decodeURIComponent(x.replace(/\+/g, " ")))));
  return { result: back["result"] || "error", setupUrl: back["setup"] };
}

// The link the connections edge function builds (backToApp), for every provider and result it sends.
function serverLink(base, provider, result) {
  const u = new URL(base);
  u.searchParams.set("provider", provider);
  u.searchParams.set("result", result);
  if (result === "not_linked") u.searchParams.set("setup", GOOGLE_HEALTH_SETUP_URL);
  return u.toString();
}

describe("the connect page’s answer", () => {
  it("every answer the server sends reads exactly as on main", () => {
    let checked = 0;
    for (const base of ["fourcore://connected", "fourcore-dev://connected", "exp+fourcore://connected"]) {
      for (const provider of ["strava", "google_health"]) {
        for (const result of ["ok", "not_linked", "denied", "error", "full"]) {
          for (const ending of ["", "#", "#_=_"]) {
            const url = serverLink(base, provider, result) + ending;
            const read = readConnectReturn(url);
            expect(read).toEqual(mainRead(url));
            expect(read.result).toBe(result);
            expect(read.setupUrl).toBe(result === "not_linked" ? GOOGLE_HEALTH_SETUP_URL : undefined);
            checked++;
          }
        }
      }
    }
    expect(checked).toBe(90);
  });

  it("an empty, missing or malformed result reads as error", () => {
    for (const url of [
      "fourcore://connected",
      "fourcore://connected?",
      "fourcore://connected?provider=strava",
      "fourcore://connected?provider=strava&result=",
      "fourcore://connected?provider=strava&result",
      "fourcore://connected?provider=strava&result=%E0%A4%A",
      "fourcore://connected?provider=strava&result=%",
      "fourcore://connected?provider=strava&result=%zz#x",
    ]) {
      expect([url, readConnectReturn(url).result]).toEqual([url, "error"]);
    }
  });

  it("an empty or malformed setup link is undefined, never an empty link", () => {
    for (const setup of ["", "%E0%A4%A", "%", "%zz"]) {
      const read = readConnectReturn(`fourcore://connected?provider=google_health&result=not_linked&setup=${setup}`);
      expect(read).toEqual({ result: "not_linked", setupUrl: undefined });
    }
    expect(readConnectReturn("fourcore://connected?provider=google_health&result=not_linked").setupUrl).toBeUndefined();
  });

  it("a plus is a space, and an encoded plus stays a plus", () => {
    expect(connectQuery("fourcore://connected?a=one+two&b=1%2B1")).toEqual({ a: "one two", b: "1+1" });
    expect(readConnectReturn("fourcore://connected?result=not+linked").result).toBe("not linked");
  });

  it("never throws on random input", () => {
    let seed = 0x9f1;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const bits = ["%", "%E0", "%A4", "%zz", "+", "=", "&", "?", "#", "result", "setup", "ok", "\u0000", "\ud800", "a"];
    for (let i = 0; i < 2000; i++) {
      let s = "fourcore://connected?";
      for (let j = 0; j < 12; j++) s += bits[Math.floor(rnd() * bits.length)];
      const read = readConnectReturn(s);
      expect(typeof read.result).toBe("string");
      expect(read.result.length > 0).toBe(true);
      expect(read.setupUrl === undefined || read.setupUrl.length > 0).toBe(true);
    }
  });
});
