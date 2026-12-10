import { describe, expect, it } from "bun:test";
import { authEmailHtml, authEmailSubject, confirmLink } from "../src/email-templates";

describe("auth email templates", () => {
  for (const kind of ["signup", "recovery"] as const) {
    it(`${kind}: shows the code and links to the web confirm page`, () => {
      const html = authEmailHtml(kind);
      expect(html).toContain("{{ .Token }}");
      expect(html).toContain(confirmLink(kind));
      expect(confirmLink(kind)).toBe(`https://app.4corefuel.com/auth/confirm?token_hash={{ .TokenHash }}&type=${kind}`);
      expect(html).not.toContain("fourcore://");
      expect(html).not.toContain("{{ .ConfirmationURL }}");
      expect(html).toContain("https://app.4corefuel.com/icon-192.png");
      expect(authEmailSubject(kind)).toContain("{{ .Token }}");
    });
  }
  it("puts the code before the link", () => {
    const html = authEmailHtml("signup");
    expect(html.indexOf("{{ .Token }}</div>")).toBeLessThan(html.indexOf("/auth/confirm"));
  });
});
