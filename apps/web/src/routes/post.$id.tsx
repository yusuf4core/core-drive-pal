import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { pageHead } from "@4core/core/head";
import { parseDeepLink } from "@4core/core/deep-links";

// A Squad post link. On a phone with the app, iOS and Android open the post straight away (a universal link,
// see public/.well-known). Anywhere else this page only says to open 4Core: posts are private to friends,
// so nothing about the post is shown or fetched here.

export const Route = createFileRoute("/post/$id")({
  head: () => {
    const base = pageHead("Open in 4Core", "Open 4Core on your phone to see this post.")();
    return { meta: [...base.meta, { name: "robots", content: "noindex" }] };
  },
  component: PostLink,
});

const BRAND = "#5802ae";

function PostLink() {
  const { id } = Route.useParams();
  const [phone, setPhone] = useState(false);
  const link = parseDeepLink(`/post/${id}`);
  const appLink = link?.kind === "post" ? `fourcore://post/${link.id}` : "fourcore://";

  useEffect(() => {
    setPhone(/iphone|ipad|ipod|android/i.test(navigator.userAgent));
  }, []);

  return (
    <main style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "#0a0a0a", color: "#fff", fontFamily: "Geist, system-ui, sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: 20 }}>
        <img src="/icon-192.png" width={56} height={56} alt="4Core" style={{ borderRadius: 14 }} />
        <h1 style={{ margin: 0, fontFamily: "Saira, system-ui, sans-serif", fontSize: 34, lineHeight: 1.35, fontWeight: 700 }}>Open in 4Core</h1>
        <p style={{ margin: 0, color: "#b5b5b5", fontSize: 17, lineHeight: 1.5 }}>Squad posts are only for friends. Open 4Core on your phone to see it.</p>
        {phone ? (
          <a href={appLink} style={{ display: "block", textAlign: "center", padding: "15px 20px", borderRadius: 999, background: BRAND, color: "#fff", fontWeight: 600, textDecoration: "none" }}>
            Open 4Core
          </a>
        ) : null}
      </div>
    </main>
  );
}
