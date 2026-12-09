import { describe, expect, it } from "bun:test";
import { checkUsernameRules, normaliseUsername } from "../src/username.ts";

describe("username rules", () => {
  it("accepts 3 to 20 letters, numbers and underscores", () => {
    for (const name of ["jake", "Jake_Morgan", "abc", "a_b_c_d_e_f_g_h_i_jk", "lifter_99"]) expect(checkUsernameRules(name)).toEqual({ ok: true });
  });

  it("rejects the wrong length or characters, with a reason", () => {
    expect(checkUsernameRules("ab")).toEqual({ ok: false, reason: "Use at least 3 characters." });
    expect(checkUsernameRules("a".repeat(21))).toEqual({ ok: false, reason: "Use 20 characters or fewer." });
    for (const name of ["jake.morgan", "jake morgan", "jäke", "jake-m", "@jake"]) expect(checkUsernameRules(name).ok).toBe(false);
  });

  it("blocks offensive words anywhere, including letter swaps", () => {
    for (const name of ["xX_sh1t_Xx", "FUCKer", "nazi_lifter", "r4pist", "big_c0ck"]) expect(checkUsernameRules(name)).toEqual({ ok: false, reason: "That username isn’t allowed. Try another." });
  });

  it("reserves staff and brand names", () => {
    for (const name of ["admin", "Support", "4core", "4Core_", "official1", "moderator"]) expect(checkUsernameRules(name)).toEqual({ ok: false, reason: "That username is reserved. Try another." });
    expect(checkUsernameRules("adminton_fan").ok).toBe(true);
  });

  it("normalises case, underscores and digit swaps", () => {
    expect(normaliseUsername("Sl4g_3r")).toBe("slager");
  });
});
