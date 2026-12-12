import { describe, expect, it } from "bun:test";
import { authEmailHtml, authEmailSubject } from "../src/email-templates";

describe("auth email templates", () => {
  for (const kind of ["signup", "recovery"] as const) {
    it(`${kind}: shows the code and nothing to click`, () => {
      const html = authEmailHtml(kind);
      expect(html).toContain("{{ .Token }}");
      expect(html).not.toContain("<a ");
      expect(html).not.toContain("href=");
      expect(html).not.toContain("/auth/confirm");
      expect(html).not.toContain("{{ .TokenHash }}");
      expect(html).not.toContain("{{ .ConfirmationURL }}");
      expect(html).not.toContain("fourcore://");
      expect(html).toContain("https://app.4corefuel.com/icon-192.png");
      expect(authEmailSubject(kind)).toContain("{{ .Token }}");
    });
  }
});
