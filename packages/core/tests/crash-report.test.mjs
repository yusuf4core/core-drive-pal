import { describe, expect, it } from "bun:test";
import { CRASH_REPORT_BREADCRUMBS, crashBreadcrumb, routeTemplate, scrubCrashEvent, scrubText } from "../src/crash-report.ts";

// Breadcrumbs shaped as @sentry/react-native 8.28.1 builds them (touchevents.js _logTouchEvent, ragetap.js check,
// tracing/reactnavigation.js, tracing/expoRouter.js, integrations/deeplink.js).
const touch = (label, path) => ({
  category: "touch",
  type: "user",
  level: "info",
  message: `Touch event within element: ${label}`,
  data: { path },
});

describe("touch breadcrumbs never leave the phone", () => {
  it("drops a tap whose label is a food name", () => {
    expect(crashBreadcrumb(touch("Chicken tikka masala, 450 kcal", [{ name: "Pressable", label: "Chicken tikka masala, 450 kcal" }, { name: "FoodRow" }]))).toBeNull();
  });
  it("drops a tap on the music bar labelled title, artist", () => {
    expect(crashBreadcrumb(touch("Dancing Queen, ABBA", [{ name: "Pressable", label: "Dancing Queen, ABBA", element: "Pressable", file: "MusicPlayer.tsx" }]))).toBeNull();
  });
  it("drops a tap named after the text inside it when there is no label", () => {
    expect(crashBreadcrumb(touch("Sam Taylor sent you a photo", [{ name: "View", label: "Sam Taylor sent you a photo" }]))).toBeNull();
  });
  it("drops a tap with only component names too, and rage taps", () => {
    expect(crashBreadcrumb(touch("FoodRow (food.tsx)", [{ name: "FoodRow", file: "food.tsx" }]))).toBeNull();
    expect(crashBreadcrumb({ category: "ui.multiClick", message: "82.5 kg", data: { clickCount: 3, path: [{ label: "82.5 kg" }] } })).toBeNull();
  });
  it("drops every other category the SDK or the native layer records", () => {
    for (const category of ["touch", "ui.click", "ui.multiClick", "ui.lifecycle", "http", "xhr", "fetch", "console", "deeplink", "navigation.dispatch", "device.orientation", "device.event", "app.lifecycle", "sentry.event", "expo-router.error_boundary", undefined]) {
      expect(crashBreadcrumb({ category, message: "anything", data: { url: "https://x.test/?q=banana" } })).toBeNull();
    }
    expect([...CRASH_REPORT_BREADCRUMBS]).toEqual(["navigation"]);
  });
});

describe("navigation breadcrumbs keep route templates only", () => {
  it("keeps the templates and nothing else", () => {
    const crumb = {
      category: "navigation",
      type: "navigation",
      level: "info",
      timestamp: 1,
      message: "Expo Router push to /squad/member/jake?invite=K7Q2PX",
      data: { from: "/food/[id]", to: "/squad/member/[id]", params: { id: "jake", q: "chicken" }, href: "/squad/member/jake", pathname: "/squad/member/jake", url: "fourcore://invite/K7Q2PX" },
    };
    expect(crashBreadcrumb(crumb)).toEqual({ category: "navigation", type: "navigation", level: "info", timestamp: 1, message: "Navigation to /squad/member/[id]", data: { from: "/food/[id]", to: "/squad/member/[id]" } });
  });
  it("leaves out a route name that is not a template", () => {
    for (const to of ["/invite/K7Q2PX", "/search?q=banana", "/member/sam@example.com", "/food/Chicken Tikka", "/food/0b8e4d2a-1c3f-4b5a-9e8d-7f6a5b4c3d2e.x", 42, null]) {
      expect(crashBreadcrumb({ category: "navigation", data: { to } })).toEqual({ category: "navigation", type: "navigation", message: "Navigation", data: {} });
    }
  });
  it("accepts the app's route shapes", () => {
    for (const name of ["/", "/(tabs)/index", "/food/[id]", "/plan/[...rest]", "/+not-found", "/one-on-one", "(auth)/sign-in"]) expect(routeTemplate(name)).toBe(name);
  });
});

describe("error messages", () => {
  it("takes an email out of an error message", () => {
    expect(scrubText("User sam.taylor+test@example.co.uk is already registered")).toBe("User [email] is already registered");
    expect(scrubText('Email address "sam@example.com" is invalid')).toBe("Email address [value] is invalid");
  });
  it("takes out quoted values, rows, URLs, ids, tokens and long numbers", () => {
    expect(scrubText('invalid input syntax for type uuid: "Chicken tikka"')).toBe("invalid input syntax for type uuid: [value]");
    expect(scrubText("Key (username)=(jake) already exists.")).toBe("Key [row] already exists.");
    expect(scrubText("Failed https://abc.supabase.co/rest/v1/foods?name=ilike.*banana* 500")).toBe("Failed [url abc.supabase.co] 500");
    expect(scrubText("Not found: 0b8e4d2a-1c3f-4b5a-9e8d-7f6a5b4c3d2e")).toBe("Not found: [id]");
    expect(scrubText("bad jwt eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl")).toBe("bad jwt [token]");
    expect(scrubText("call +44 7700 900123 now")).toBe("call [number] now");
    expect(scrubText("code 9f8e7d6c5b4a3f2e1d0c")).toBe("code [id]");
    expect(scrubText("a 'Banana bread' row")).toBe("a [value] row");
  });
  it("keeps the wording the code chose, including the property an engine could not read", () => {
    expect(scrubText("Cannot read property 'name' of undefined")).toBe("Cannot read property 'name' of undefined");
    expect(scrubText("undefined is not an object (evaluating 'food.macros.protein')")).toBe("undefined is not an object (evaluating 'food.macros.protein')");
    expect(scrubText("Request timed out after 15000 ms.")).toBe("Request timed out after 15000 ms.");
    expect(scrubText("4Core test crash")).toBe("4Core test crash");
  });
  it("caps a long message", () => {
    expect(scrubText("a".repeat(500))).toBe(`${"a".repeat(200)}...`);
  });
});

describe("the whole event", () => {
  it("leaves no member text, user, request, extra or native breadcrumb in it", () => {
    const event = {
      message: "Saved for sam@example.com",
      exception: { values: [{ type: "AuthApiError", value: "User sam@example.com not found", mechanism: { type: "generic", handled: true, data: { body: "Banana" } } }] },
      breadcrumbs: [
        touch("Dancing Queen, ABBA", [{ name: "Pressable", label: "Dancing Queen, ABBA" }]),
        { category: "http", type: "http", data: { url: "https://abc.supabase.co/rest/v1/foods?name=ilike.*banana*" } },
        { category: "navigation", data: { from: "/(tabs)/fuel", to: "/food/[id]", params: { id: "123" } } },
      ],
      user: { id: "u1", email: "sam@example.com" },
      request: { url: "https://x.test" },
      extra: { food: "Banana" },
      server_name: "Sam's iPhone",
      transaction: "/invite/K7Q2PX",
      contexts: { device: { model: "iPhone17,1", name: "Sam's iPhone" }, os: { name: "iOS" }, route: { path: "/invite/K7Q2PX", params: { code: "K7Q2PX" } } },
    };
    const out = scrubCrashEvent(event);
    expect(out).toEqual({
      message: "Saved for [email]",
      exception: { values: [{ type: "AuthApiError", value: "User [email] not found", mechanism: { type: "generic", handled: true } }] },
      breadcrumbs: [{ category: "navigation", type: "navigation", message: "Navigation to /food/[id]", data: { from: "/(tabs)/fuel", to: "/food/[id]" } }],
      contexts: { device: { model: "iPhone17,1" }, os: { name: "iOS" } },
    });
    const sent = JSON.stringify(out);
    for (const word of ["sam@", "Dancing", "ABBA", "banana", "Banana", "K7Q2PX", "Sam's", "u1"]) expect(sent.includes(word)).toBe(false);
  });
  it("scrubs a message entry and drops its params", () => {
    expect(scrubCrashEvent({ logentry: { message: "Hi %s", formatted: "Hi sam@example.com", params: ["sam@example.com"] } })).toEqual({ logentry: { message: "Hi %s", formatted: "Hi [email]" } });
  });
  it("keeps a templated transaction name", () => {
    expect(scrubCrashEvent({ transaction: "/food/[id]" }).transaction).toBe("/food/[id]");
  });
});
