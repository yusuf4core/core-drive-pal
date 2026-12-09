import { describe, expect, it } from "bun:test";
import { ACCOUNT_MIN_AGE, ageOn, parseDateOfBirth, validateSignUp } from "../src/signup.ts";

const today = new Date(2026, 11, 9); // 9 December 2026, local time
const dob = (day, month, year) => ({ day, month, year });
const good = { firstName: " Jake ", email: " Jake@Example.com ", password: "long-enough", dateOfBirth: dob("14", "3", "1994") };

describe("parseDateOfBirth", () => {
  it("turns day, month and year into an ISO date", () => {
    expect(parseDateOfBirth("14", "3", "1994")).toBe("1994-03-14");
    expect(parseDateOfBirth("01", "01", "2000")).toBe("2000-01-01");
    expect(parseDateOfBirth("29", "2", "2008")).toBe("2008-02-29");
  });

  it("rejects dates that do not exist or are not numbers", () => {
    for (const [d, m, y] of [["31", "2", "2000"], ["29", "2", "2007"], ["0", "1", "2000"], ["1", "13", "2000"], ["1", "1", "99"], ["1", "1", "1899"], ["a", "1", "2000"], ["", "", ""], ["1.5", "1", "2000"]]) {
      expect(parseDateOfBirth(d, m, y)).toBeNull();
    }
  });
});

describe("ageOn", () => {
  it("counts whole years, turning over on the birthday", () => {
    expect(ageOn("2010-12-09", today)).toBe(16);
    expect(ageOn("2010-12-10", today)).toBe(15);
    expect(ageOn("2010-11-30", today)).toBe(16);
    expect(ageOn("1994-03-14", today)).toBe(32);
  });
});

describe("validateSignUp", () => {
  it("accepts a valid member and tidies name and email", () => {
    expect(validateSignUp(good, today)).toEqual({ ok: true, value: { firstName: "Jake", email: "jake@example.com", password: "long-enough", dateOfBirth: "1994-03-14" } });
  });

  it(`blocks anyone under ${ACCOUNT_MIN_AGE}, and lets them in on their birthday`, () => {
    const young = validateSignUp({ ...good, dateOfBirth: dob("10", "12", "2010") }, today);
    expect(young).toEqual({ ok: false, underAge: true, errors: {} });
    expect(validateSignUp({ ...good, dateOfBirth: dob("9", "12", "2010") }, today).ok).toBe(true);
  });

  it("gives one short reason per field", () => {
    const verdict = validateSignUp({ firstName: " ", email: "jake@", password: "short", dateOfBirth: dob("31", "2", "2000") }, today);
    expect(verdict.ok).toBe(false);
    expect(verdict.underAge).toBe(false);
    expect(verdict.errors).toEqual({ firstName: "Add your first name.", email: "Enter a valid email.", password: "Use at least 8 characters.", dateOfBirth: "Enter a real date, like 14 03 2004." });
  });

  it("rejects long names and future dates", () => {
    const verdict = validateSignUp({ ...good, firstName: "x".repeat(51), dateOfBirth: dob("1", "1", "2027") }, today);
    expect(verdict.errors).toEqual({ firstName: "Use 50 characters or fewer.", dateOfBirth: "That date is in the future." });
  });

  it("keeps copy free of em dashes", () => {
    const verdict = validateSignUp({ firstName: "", email: "", password: "", dateOfBirth: dob("", "", "") }, today);
    for (const reason of Object.values(verdict.errors)) expect(reason.includes("—")).toBe(false);
  });
});
