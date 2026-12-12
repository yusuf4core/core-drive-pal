import { describe, expect, it } from "bun:test";
import { accountDeleted, currentConsents, exportFileName, exportSummary } from "../src/account.ts";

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
