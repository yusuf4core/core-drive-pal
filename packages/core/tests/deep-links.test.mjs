import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COLLECTIONS } from "../src/collections.ts";
import { COLLECTION_ID_MAX, deepLinkBase, deepLinkRoute, isHomeLink, parseDeepLink, postLink, safeDecode } from "../src/deep-links.ts";
import { parseGroupCode } from "../src/groups.ts";
import { parseFriendCode } from "../src/squad.ts";

const POST = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";

describe("deep links", () => {
  test("group links, in every form", () => {
    for (const raw of ["https://app.4corefuel.com/group/ABCD2345", "fourcore://group/abcd-2345", "/group/ABCD2345", "https://app.4corefuel.com/group/ABCD2345?ref=share"]) {
      expect(parseDeepLink(raw)).toEqual({ kind: "group", code: "ABCD2345" });
    }
  });

  test("friend invite links", () => {
    expect(parseDeepLink("https://app.4corefuel.com/invite/WXYZ-6789")).toEqual({ kind: "invite", code: "WXYZ6789" });
    expect(parseDeepLink("fourcore://invite/wxyz6789")).toEqual({ kind: "invite", code: "WXYZ6789" });
  });

  test("post links", () => {
    expect(parseDeepLink(`fourcore://squad/post/${POST}`)).toEqual({ kind: "post", id: POST });
    expect(parseDeepLink(`/post/${POST.toUpperCase()}`)).toEqual({ kind: "post", id: POST });
    expect(parseDeepLink(`https://app.4corefuel.com/post/${POST}`)).toEqual({ kind: "post", id: POST });
    expect(parseDeepLink(`fourcore://post/${POST}`)).toEqual({ kind: "post", id: POST });
    expect(parseDeepLink(postLink(POST.toUpperCase()))).toEqual({ kind: "post", id: POST });
    expect(postLink(POST)).toBe(`https://app.4corefuel.com/post/${POST}`);
  });

  test("anything else is left to the router", () => {
    for (const raw of ["fourcore://auth/callback", "https://app.4corefuel.com/auth/confirm?token=1", "/group/", "/group/NOPE", "/invite/O0O0O0O0", "/squad/post/not-a-uuid", "/", "", "https://example.com/group/ABCD2345", "fourcore://group/ABCD2345/extra"]) {
      expect(parseDeepLink(raw)).toBeNull();
    }
  });

  test("each opens its own screen over Squad", () => {
    expect(deepLinkRoute({ kind: "group", code: "ABCD2345" })).toEqual({ pathname: "/squad/group/join", params: { code: "ABCD2345" } });
    expect(deepLinkRoute({ kind: "invite", code: "WXYZ6789" })).toEqual({ pathname: "/squad/add", params: { code: "WXYZ6789" } });
    expect(deepLinkRoute({ kind: "post", id: POST })).toEqual({ pathname: "/squad/post/[id]", params: { id: POST } });
  });

  test("every valid form, scheme and web host, upper and lower case, reads as on main", () => {
    const hosts = ["https://app.4corefuel.com", "HTTPS://APP.4COREFUEL.COM", "http://app.4corefuel.com", "fourcore:/", "FOURCORE:/", ""];
    const table = [
      ["/group/ABCD2345", { kind: "group", code: "ABCD2345" }],
      ["/group/abcd2345", { kind: "group", code: "ABCD2345" }],
      ["/group/abcd-2345", { kind: "group", code: "ABCD2345" }],
      ["/group/ABCD%2D2345", { kind: "group", code: "ABCD2345" }],
      ["/invite/WXYZ6789", { kind: "invite", code: "WXYZ6789" }],
      ["/invite/wxyz-6789", { kind: "invite", code: "WXYZ6789" }],
      ["/invite/WXYZ%2D6789", { kind: "invite", code: "WXYZ6789" }],
      [`/post/${POST}`, { kind: "post", id: POST }],
      [`/post/${POST.toUpperCase()}`, { kind: "post", id: POST }],
      [`/squad/post/${POST}`, { kind: "post", id: POST }],
      [`/squad/post/${POST.toUpperCase()}`, { kind: "post", id: POST }],
    ];
    for (const host of hosts) {
      for (const [path, want] of table) {
        for (const tail of ["", "?ref=share", "#top", "/"]) {
          const raw = `${host}${path}${tail}`;
          expect(parseDeepLink(raw)).toEqual(want);
          expect(mainParse(raw)).toEqual(want);
        }
      }
    }
  });

  test("a malformed link is not ours, and never throws", () => {
    const bad = [
      "fourcore://group/%E0%A4%A",
      "fourcore://invite/%E0%A4%A",
      "/group/%E0%A4%A",
      "/invite/%E0%A4%A",
      "https://app.4corefuel.com/group/%E0%A4%A",
      "https://app.4corefuel.com/invite/%E0%A4%A",
      "/group/%",
      "/invite/%",
      "/group/%zz",
      "/invite/%zz",
      "/post/%",
      "/squad/post/%zz",
      "fourcore://collections/%E0%A4%A",
      "https://app.4corefuel.com/collections/%E0%A4%A",
      "/collections/%E0%A4%A",
      `/group/${"%".repeat(5000)}`,
      `/invite/${"A".repeat(1_000_000)}`,
      `fourcore://${"/".repeat(100_000)}group/ABCD2345`,
      "/".repeat(200_000),
      "\u0000\uD800/group/\uDFFF",
      "about:blank",
      "data:text/html,x",
      "fourcore:",
      "fourcore:///",
      "//group//",
    ];
    for (const raw of bad) expect(() => parseDeepLink(raw)).not.toThrow();
    for (const raw of bad.slice(0, 17)) expect(parseDeepLink(raw)).toBeNull();
    expect(() => mainParse("fourcore://group/%E0%A4%A")).toThrow(URIError);
    for (const notText of [undefined, null, 42, {}, [], Symbol("x"), () => "/group/ABCD2345", { toString: () => { throw new Error("x"); } }]) {
      expect(parseDeepLink(notText)).toBeNull();
    }
  });

  test("safeDecode: null for a bad escape, the text otherwise", () => {
    expect(safeDecode("%E0%A4%A")).toBeNull();
    expect(safeDecode("%")).toBeNull();
    expect(safeDecode("%zz")).toBeNull();
    expect(safeDecode("ABCD%2D2345")).toBe("ABCD-2345");
    expect(safeDecode("plain")).toBe("plain");
  });

  test("fuzz: thousands of random links never throw, and match main wherever main did not throw", () => {
    let seed = 0x4c0e;
    const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
    const pick = (xs) => xs[Math.floor(next() * xs.length)];
    const bits = ["/", "//", "%", "%2D", "%E0", "%A4", "%zz", "%%", "group", "invite", "post", "squad", "fourcore:", "https://app.4corefuel.com", "?", "#", "-", " ", "ABCD", "2345", "wxyz", "6789", POST, "\u0000", "\uD800", "é", "\t"];
    const started = Date.now();
    let compared = 0;
    for (let i = 0; i < 5000; i++) {
      let raw = "";
      const n = 1 + Math.floor(next() * 8);
      for (let j = 0; j < n; j++) raw += next() < 0.8 ? pick(bits) : String.fromCharCode(Math.floor(next() * 0x10000));
      let got;
      expect(() => (got = parseDeepLink(raw))).not.toThrow();
      let before;
      try {
        before = mainParse(raw);
      } catch {
        continue;
      }
      expect(got).toEqual(before);
      compared++;
    }
    expect(compared).toBeGreaterThan(3000);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("the parser decodes only through safeDecode", () => {
    const src = readFileSync(new URL("../src/deep-links.ts", import.meta.url), "utf8");
    expect(src.match(/decodeURIComponent\(/g)?.length).toBe(1);
    expect(src).toContain("return decodeURIComponent(part);");
  });
});

describe("a link to the app's start", () => {
  test("is the widget's link, or a bare /", () => {
    for (const raw of ["fourcore:///", "fourcore://", "FOURCORE:///", "/", "fourcore:///?from=widget", " fourcore:/// "]) expect(isHomeLink(raw)).toBe(true);
  });
  test("is nothing else, and never throws", () => {
    for (const raw of ["fourcore:///logger", "fourcore://group/abcd-2345", "/run", "https://example.com/", "spotify://", "", null, undefined, 42, {}]) expect(isHomeLink(raw)).toBe(false);
  });
});

describe("collection links", () => {
  test("a collection link is read, and opens over Today so closing it leaves Today", () => {
    for (const raw of ["fourcore://collections/before-training", "/collections/before-training", "fourcore://collections/Before-Training?x=1"]) {
      expect(parseDeepLink(raw)).toEqual({ kind: "collection", id: "before-training" });
    }
    const link = { kind: "collection", id: "home-dumbbells" };
    expect(deepLinkRoute(link)).toEqual({ pathname: "/collections/[id]", params: { id: "home-dumbbells" } });
    expect(deepLinkBase(link)).toBe("/");
    // The others still open over Squad.
    expect(deepLinkBase({ kind: "post", id: "x" })).toBe("/squad");
    expect(deepLinkBase({ kind: "group", code: "ABCD2345" })).toBe("/squad");
  });

  test("anything else under collections is left to the router", () => {
    for (const raw of ["fourcore://collections", "/collections/a/b", "/collections/..", "/collections/has space"]) expect(parseDeepLink(raw)).toBe(null);
  });

  test("a good collection link reads exactly as before the parser stopped throwing", () => {
    const hosts = ["https://app.4corefuel.com", "HTTPS://APP.4COREFUEL.COM", "fourcore:/", "FOURCORE:/", ""];
    const paths = [...COLLECTIONS.map((c) => `/collections/${c.id}`), "/collections/Before-Training", "/collections/before%2Dtraining", "/collections/-x", "/collections/a--b", "/collections/a%2Fb"];
    for (const host of hosts) {
      for (const path of paths) {
        for (const tail of ["", "?ref=share", "#top", "/"]) {
          const raw = `${host}${path}${tail}`;
          expect(parseDeepLink(raw)).toEqual(beforeParseCollection(raw));
        }
      }
    }
    for (const c of COLLECTIONS) expect(parseDeepLink(`fourcore://collections/${c.id}`)).toEqual({ kind: "collection", id: c.id });
  });

  test("a collection id is a short slug: every real one fits, a longer one is not ours", () => {
    const longest = Math.max(...COLLECTIONS.map((c) => c.id.length));
    expect(longest).toBeLessThanOrEqual(COLLECTION_ID_MAX);
    expect(COLLECTION_ID_MAX).toBeLessThanOrEqual(64);
    const atLimit = "a".repeat(COLLECTION_ID_MAX);
    expect(parseDeepLink(`/collections/${atLimit}`)).toEqual({ kind: "collection", id: atLimit });
    expect(parseDeepLink(`/collections/${atLimit}a`)).toBeNull();
    expect(parseDeepLink(`/collections/${"ab-".repeat(2000)}ab`)).toBeNull();
    expect(parseDeepLink(`/collections/${"a".repeat(5000)}`)).toBeNull();
  });
});

// This branch's collection reading before the parser stopped throwing, kept to prove good links read as they did.
function beforeParseCollection(raw) {
  const path = raw.trim().replace(/^https?:\/\/app\.4corefuel\.com/i, "").replace(/^fourcore:\/\//i, "/").replace(/[?#].*$/, "").replace(/\/+/g, "/");
  const parts = path.split("/").filter(Boolean);
  if (parts.length !== 2 || parts[0] !== "collections") return null;
  const slug = decodeURIComponent(parts[1]).toLowerCase();
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? { kind: "collection", id: slug } : null;
}

// main's parser before this change, kept here to prove that good links read exactly as they did.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function mainParse(raw) {
  const path = raw.trim().replace(/^https?:\/\/app\.4corefuel\.com/i, "").replace(/^fourcore:\/\//i, "/").replace(/[?#].*$/, "").replace(/\/+/g, "/");
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 2 && parts[0] === "group") {
    const code = parseGroupCode(decodeURIComponent(parts[1]));
    return code ? { kind: "group", code } : null;
  }
  if (parts.length === 2 && parts[0] === "invite") {
    const code = parseFriendCode(decodeURIComponent(parts[1]));
    return code ? { kind: "invite", code } : null;
  }
  const id = parts.length === 3 && parts[0] === "squad" && parts[1] === "post" ? parts[2] : parts.length === 2 && parts[0] === "post" ? parts[1] : null;
  return id && UUID.test(id) ? { kind: "post", id: id.toLowerCase() } : null;
}
