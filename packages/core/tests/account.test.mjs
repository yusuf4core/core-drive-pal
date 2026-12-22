import { describe, expect, it } from "bun:test";
import { accountDeleted, analyticsAllowed, analyticsBeforeSend, analyticsClientOptions, ANALYTICS_KEPT_PROPERTIES, ANALYTICS_CONSENT, ANALYTICS_EVENTS, analyticsOffered, analyticsProperties, analyticsSends, currentConsents, DELETE_ATTEMPTS, deleteRetryDelayMs, deletionAlertText, deletionCaller, deletionIncompleteMessage, exportFileName, exportSummary } from "../src/account.ts";

describe("export my data", () => {
  it("names the file by the member's day", () => {
    expect(exportFileName("2026-12-12")).toBe("4core-data-2026-12-12.json");
  });
  it("refuses anything that isn't a date", () => {
    expect(() => exportFileName("12/12/2026")).toThrow();
  });
  it("counts records and photos", () => {
    expect(exportSummary({ tables: { a: [1, 2], b: [3] }, files: [] })).toBe("3 records");
    expect(exportSummary({ tables: { a: [1] }, files: [{}] })).toBe("1 record and 1 photo");
    expect(exportSummary({ tables: { a: Array(1200).fill(0) }, files: [{}, {}] })).toBe("1,200 records and 2 photos");
  });
});

describe("delete account", () => {
  it("is done only when the server deleted everything", () => {
    expect(accountDeleted({ deleted: true, leftovers: [] })).toBe(true);
    expect(accountDeleted({ deleted: true })).toBe(true);
  });
  it("is not done when anything was left, or on an error", () => {
    expect(accountDeleted({ deleted: true, leftovers: ["food_logs"] })).toBe(false);
    expect(accountDeleted({ error: "Could not delete your account. Try again." })).toBe(false);
    expect(accountDeleted(null)).toBe(false);
  });
});

describe("consents", () => {
  it("takes the newest answer for each kind", () => {
    expect(
      currentConsents([
        { kind: "marketing", granted: true, created_at: "2026-12-01T10:00:00Z" },
        { kind: "marketing", granted: false, created_at: "2026-12-10T10:00:00Z" },
        { kind: "health_data", granted: true, created_at: "2026-12-01T10:00:00Z" },
      ]),
    ).toEqual({ marketing: false, health_data: true });
  });
  it("leaves out kinds never asked", () => {
    expect(currentConsents([])).toEqual({});
  });
});

describe("delete account, step by step", () => {
  it("reads Auth's answer about the caller", () => {
    expect(deletionCaller({ user: true })).toBe("signed-in");
    // Auth checked the token, then found no user: a repeat call after the account went.
    expect(deletionCaller({ user: false, status: 403, code: "user_not_found" })).toBe("already-deleted");
    // A stalled Auth is not the member signing out.
    expect(deletionCaller({ user: false, status: 504, code: "request_timeout" })).toBe("unreachable");
    expect(deletionCaller({ user: false, status: 500 })).toBe("unreachable");
    expect(deletionCaller({ user: false })).toBe("unreachable");
    expect(deletionCaller({ user: false, status: 401, code: "bad_jwt" })).toBe("signed-out");
    expect(deletionCaller({ user: false, status: 403, code: "session_not_found" })).toBe("signed-out");
  });

  it("tries each step three times, waiting a little longer each time", () => {
    expect(DELETE_ATTEMPTS).toBe(3);
    expect([1, 2, 3].map(deleteRetryDelayMs)).toEqual([0, 500, 2000]);
  });

  it("tells the member to try again, and the team what was done", () => {
    expect(deletionIncompleteMessage("auth-user")).toContain("Try again to finish");
    expect(deletionIncompleteMessage("caller")).toContain("Check your connection");
    const text = deletionAlertText({ userId: "u-1", step: "auth-user", error: "context deadline exceeded", filesDeleted: 1, authUserGone: false });
    expect(text).toContain("account u-1 stopped at the auth-user step after 3 tries");
    expect(text).toContain("1 file deleted; auth user not deleted yet");
    expect(text).not.toMatch(/@/);
  });
});

describe("usage analytics consent", () => {
  it("is off until the member turns it on", () => {
    expect(analyticsAllowed(undefined)).toBe(false);
    expect(analyticsAllowed(null)).toBe(false);
    expect(analyticsAllowed({})).toBe(false);
    expect(analyticsAllowed({ marketing: true, health_data: true })).toBe(false);
    expect(analyticsAllowed({ analytics: true })).toBe(true);
  });
  it("follows the newest answer, so turning it off stops it", () => {
    const records = [
      { kind: "analytics", granted: true, created_at: "2026-12-01T10:00:00Z" },
      { kind: "analytics", granted: false, created_at: "2026-12-10T10:00:00Z" },
    ];
    expect(analyticsAllowed(currentConsents(records))).toBe(false);
  });
  it("is for adults only: under 18s and an unknown age never send", () => {
    expect(analyticsOffered("18+")).toBe(true);
    expect(analyticsOffered("16-17")).toBe(false);
    expect(analyticsOffered(null)).toBe(false);
    expect(analyticsOffered(undefined)).toBe(false);
    expect(analyticsSends({ analytics: true }, "18+")).toBe(true);
    expect(analyticsSends({ analytics: true }, "16-17")).toBe(false);
    expect(analyticsSends({ analytics: true }, null)).toBe(false);
    expect(analyticsSends({ analytics: false }, "18+")).toBe(false);
    expect(analyticsSends(undefined, "18+")).toBe(false);
  });
  it("sends the spec's key events by name, with no values except a permission prompt's answer", () => {
    expect(ANALYTICS_EVENTS).toContain("log_food");
    expect(ANALYTICS_EVENTS).toContain("workout_finished");
    expect(ANALYTICS_EVENTS).toContain("permission_prompt");
    expect(new Set(ANALYTICS_EVENTS).size).toBe(ANALYTICS_EVENTS.length);
    expect(ANALYTICS_EVENTS.every((e) => /^[a-z_]+$/.test(e))).toBe(true);
    expect(analyticsProperties("log_food")).toEqual({});
    expect(analyticsProperties("log_food", { permission: "camera", result: "granted" })).toEqual({});
    expect(analyticsProperties("permission_prompt", { permission: "location", result: "denied" })).toEqual({ permission: "location", result: "denied" });
    expect(analyticsProperties("permission_prompt")).toEqual({});
  });
  it("says what is collected and that health data never is", () => {
    expect(ANALYTICS_CONSENT.label).toBe("Usage analytics");
    expect(ANALYTICS_CONSENT.detail).toMatch(/random ID/);
    expect(ANALYTICS_CONSENT.detail).toMatch(/Never your health data/);
  });
});

describe("what an analytics event carries", () => {
  // Everything posthog-react-native 5.x puts on an event by default, as its source builds them.
  const sdkEvent = () => ({
    uuid: "0190a3c2-0000-7000-8000-000000000000",
    event: "permission_prompt",
    timestamp: new Date("2026-12-21T09:00:00Z"),
    properties: {
      permission: "camera", result: "granted",
      $app_version: "1.4.0", $app_build: "42", $app_name: "4Core", $app_namespace: "com.fourcore.app",
      $device_type: "Mobile", $device_manufacturer: "Apple", $device_name: "iPhone 16", $device_model: "iPhone17,3",
      $os_name: "iOS", $os_version: "26.1", $locale: "en-GB", $timezone: "Europe/London", $is_emulator: false,
      $screen_width: 393, $screen_height: 852, $app_language: "en-GB",
      $lib: "posthog-react-native", $lib_version: "5.4.4", $session_id: "0190a3c2-1111", $is_identified: false,
      $active_feature_flags: ["x"], "$feature/x": true, $recording_status: "disabled", $sdk_debug_pending_queue_size: 0,
      $set: { name: "test" }, $geoip_disable: true,
    },
    $set: { name: "test" },
    $set_once: { first_seen: "today" },
    options: { process_person_profile: false },
  });

  it("keeps only the app version, the prompt’s two words and no location lookup", () => {
    const out = analyticsBeforeSend(sdkEvent());
    expect(out.properties).toEqual({ $app_version: "1.4.0", permission: "camera", result: "granted", $geoip_disable: true });
    expect(out.$set).toBeUndefined();
    expect(out.$set_once).toBeUndefined();
    expect(out.event).toBe("permission_prompt");
    expect(out.options).toEqual({ process_person_profile: false });
  });

  it("fails if a default device property comes back", () => {
    const out = analyticsBeforeSend({ event: "workout_finished", properties: sdkEvent().properties });
    for (const key of Object.keys(out.properties)) expect(ANALYTICS_KEPT_PROPERTIES).toContain(key);
    for (const key of ["$device_model", "$device_name", "$device_manufacturer", "$device_type", "$os_name", "$os_version", "$locale", "$timezone", "$screen_width", "$screen_height", "$app_language", "$session_id", "$lib", "$is_emulator"]) {
      expect(out.properties).not.toHaveProperty(key);
    }
  });

  it("always turns the location lookup off, even if a property says otherwise", () => {
    expect(analyticsBeforeSend({ event: "core_closed", properties: { $geoip_disable: false } }).properties).toEqual({ $geoip_disable: true });
    expect(analyticsBeforeSend({ event: "core_closed" }).properties).toEqual({ $geoip_disable: true });
  });

  it("drops every event that is not one of ours", () => {
    for (const name of ["Application Opened", "Application Installed", "$screen", "$exception", "$feature_flag_called", "$autocapture", "$identify", "$snapshot"]) {
      expect(analyticsBeforeSend({ event: name, properties: {} })).toBeNull();
    }
    for (const name of ANALYTICS_EVENTS) expect(analyticsBeforeSend({ event: name })).not.toBeNull();
  });

  it("sets the client up with the app version as its only app property, and everything extra off", () => {
    const o = analyticsClientOptions("1.4.0");
    expect(o.customAppProperties).toEqual({ $app_version: "1.4.0", $timezone: null });
    expect(o).toMatchObject({
      persistence: "memory", personProfiles: "never", disableGeoip: true, captureAppLifecycleEvents: false,
      enableSessionReplay: false, disableSurveys: true, preloadFeatureFlags: false, disableRemoteFeatureFlags: true,
      sendFeatureFlagEvent: false, setDefaultPersonProperties: false, errorTracking: { autocapture: false },
    });
    expect(o.before_send).toBe(analyticsBeforeSend);
    expect(analyticsClientOptions(null).customAppProperties.$app_version).toBeNull();
  });
});
