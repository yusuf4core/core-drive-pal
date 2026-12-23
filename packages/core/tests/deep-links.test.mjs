import { describe, expect, test } from "bun:test";
import { deepLinkBase, deepLinkRoute, parseDeepLink, postLink } from "../src/deep-links.ts";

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
});
