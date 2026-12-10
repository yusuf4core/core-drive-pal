import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { pageHead } from "@4core/core/head";

// The button in 4Core sign-up and password reset emails comes here. On a phone with the app, iOS
// opens the app straight away (a universal link, see public/.well-known). Anywhere else this page
// tries the app once, then explains the 6-digit code, which works on any device.

export const Route = createFileRoute("/auth/confirm")({
  head: pageHead("Finish in 4Core", "Open 4Core on your phone to finish."),
  validateSearch: (search: Record<string, unknown>) => ({
    token_hash: typeof search["token_hash"] === "string" ? search["token_hash"] : undefined,
    type: search["type"] === "recovery" ? ("recovery" as const) : ("signup" as const),
  }),
  component: Confirm,
});

const BRAND = "#5802ae";

function Confirm() {
  const { token_hash, type } = Route.useSearch();
  const [phone, setPhone] = useState(false);
  const appLink = `fourcore://auth/confirm?${new URLSearchParams({ ...(token_hash ? { token_hash } : {}), type }).toString()}`;
  const reset = type === "recovery";

  useEffect(() => {
    const mobile = /iphone|ipad|ipod|android/i.test(navigator.userAgent);
    setPhone(mobile);
    if (mobile && token_hash) window.location.href = appLink;
  }, [appLink, token_hash]);

  return (
    <main style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "#0a0a0a", color: "#fff", fontFamily: "Geist, system-ui, sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 20 }}>
        <img src="/icon-192.png" width={56} height={56} alt="4Core" style={{ borderRadius: 14 }} />
        <h1 style={{ margin: 0, fontFamily: "Saira, system-ui, sans-serif", fontSize: 34, lineHeight: 1.1, fontWeight: 700 }}>Open 4Core on your phone to finish</h1>
        <p style={{ margin: 0, color: "#b5b5b5", fontSize: 17, lineHeight: 1.5 }}>
          {reset ? "To choose a new password, enter the 6-digit code from the email in 4Core." : "To confirm your email, enter the 6-digit code from the email in 4Core."}
        </p>
        <ol style={{ margin: 0, paddingLeft: 20, listStyle: "decimal", color: "#b5b5b5", fontSize: 16, lineHeight: 1.7 }}>
          <li>Open 4Core on your phone.</li>
          <li>{reset ? "Go to Reset password and ask for a code." : "Go to the Check your email screen."}</li>
          <li>Type the 6-digit code shown in the email.</li>
        </ol>
        {phone && token_hash ? (
          <a href={appLink} style={{ display: "block", textAlign: "center", padding: "15px 20px", borderRadius: 999, background: BRAND, color: "#fff", fontWeight: 600, textDecoration: "none" }}>
            Open 4Core
          </a>
        ) : null}
        <p style={{ margin: 0, color: "#7a7a7a", fontSize: 14, lineHeight: 1.5 }}>The code works for one hour. If it has run out, ask for a new one in the app.</p>
      </div>
    </main>
  );
}
