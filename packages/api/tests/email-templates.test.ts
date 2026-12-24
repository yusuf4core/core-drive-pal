import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AUTH_REDIRECT_URLS } from "@4core/core/social-sign-in";
import { ALLOWED_TEMPLATE_VARIABLES, AUTH_EMAIL_KINDS, authEmailHtml, authEmailSettings, authEmailSubject } from "../src/email-templates";

/** Anything in an email that could be clicked, or that Supabase turns into a link or a redirect. */
function linksIn(text: string): string[] {
  const found: string[] = [];
  if (/<a[\s>]/i.test(text)) found.push("<a>");
  if (/href\s*=/i.test(text)) found.push("href");
  if (/fourcore:\/\//i.test(text)) found.push("fourcore://");
  // The only web address allowed is the logo image.
  for (const url of text.match(/https?:\/\/[^\s"'<>)]+/g) ?? []) if (url !== "https://app.4corefuel.com/icon-192.png") found.push(url);
  // Supabase template variables: only the code and the email addresses. ConfirmationURL, TokenHash, RedirectTo,
  // SiteURL and Data would all put a link or a redirect in the email.
  for (const v of text.match(/\{\{[^}]*\}\}/g) ?? []) if (!(ALLOWED_TEMPLATE_VARIABLES as readonly string[]).includes(v)) found.push(v);
  return found;
}

describe("auth email templates", () => {
  it("every kind Supabase Auth can send with a link is templated", () => {
    expect([...AUTH_EMAIL_KINDS].sort()).toEqual(["email_change", "invite", "magic_link", "reauthentication", "recovery", "signup"]);
  });

  for (const kind of AUTH_EMAIL_KINDS) {
    it(`${kind}: shows the code and nothing to click`, () => {
      const html = authEmailHtml(kind);
      expect(html).toContain("{{ .Token }}");
      expect(linksIn(html)).toEqual([]);
      expect(html).toContain("https://app.4corefuel.com/icon-192.png");
      expect(authEmailSubject(kind)).toContain("{{ .Token }}");
      expect(linksIn(authEmailSubject(kind))).toEqual([]);
    });
  }

  it("the check finds a link or redirect variable if one is added", () => {
    expect(linksIn('<a href="{{ .ConfirmationURL }}">Confirm</a>')).toEqual(["<a>", "href", "{{ .ConfirmationURL }}"]);
    expect(linksIn("{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&redirect_to={{ .RedirectTo }}")).toEqual(["{{ .SiteURL }}", "{{ .TokenHash }}", "{{ .RedirectTo }}"]);
    expect(linksIn("Open https://evil.example/x")).toEqual(["https://evil.example/x"]);
  });

  it("auth:config sends a subject and a code-only template for all six, and nothing else with a link", () => {
    const settings = authEmailSettings();
    const names = ["confirmation", "recovery", "magic_link", "email_change", "invite", "reauthentication"];
    expect(Object.keys(settings).sort()).toEqual(names.flatMap((n) => [`mailer_subjects_${n}`, `mailer_templates_${n}_content`]).sort());
    for (const [key, value] of Object.entries(settings)) expect({ key, links: linksIn(value) }).toEqual({ key, links: [] });
    const script = readFileSync(join(import.meta.dir, "..", "scripts", "auth-config.ts"), "utf8");
    expect(script).toContain("...authEmailSettings(),");
    expect(script).not.toMatch(/mailer_templates_\w+_content:/);
  });

  it("the redirect allow list is empty, with the Apple flag on or off", () => {
    expect(AUTH_REDIRECT_URLS).toEqual([]);
    const script = readFileSync(join(import.meta.dir, "..", "scripts", "auth-config.ts"), "utf8");
    expect(script).toContain('uri_allow_list: AUTH_REDIRECT_URLS.join(","),');
    // No switch can add an entry: the list does not depend on APPLE_SIGN_IN or anything else in the environment.
    expect(script).not.toContain("APPLE_SIGN_IN");
    expect(script.match(/uri_allow_list/g)?.length).toBe(3); // the setting, and printing it back (key and value)
  });
});
