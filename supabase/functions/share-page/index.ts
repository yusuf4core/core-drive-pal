// The one way to a public share link's page and picture (packages/core/src/share-links.ts), called only by the site's
// Pages Function for app.4corefuel.com/s/<id> and /s/<id>/picture. No sign-in: anyone with a link may see it.
//
//   GET ?id=<id>            -> 200 { ok: true, link: <public fields> }, or 404 { ok: false } for no live link
//   GET ?id=<id>&picture=1  -> 200 the card's JPEG, or 404
//
// Every answer first checks the server switch (PUBLIC_SHARE_LINKS, SHARE_LINKS_SWITCH): while it is not "on", every
// link answers 404, so pages and pictures stop together. Then public_share_link (live, not deleted, member not
// suspended), and only then the picture from the private share-cards bucket. So a deleted, taken-down or suspended
// link's picture stops loading once the site's one-minute cache ends, whether or not storage has been swept yet.
import { PUBLIC_SHARE_FIELDS, SHARE_LINKS_SWITCH, isShareLinkId, publicShareView, shareLinksSwitchOn } from "../../../packages/core/src/share-links.ts";
import { adminClient, SHARE_CARD_BUCKET } from "../_shared/http.ts";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, "Content-Type": "application/json" } });
const gone = () => answer({ ok: false }, 404);

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return answer({ ok: false }, 405);
  if (!shareLinksSwitchOn(Deno.env.get(SHARE_LINKS_SWITCH))) return gone();
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!isShareLinkId(id)) return gone();
  const admin = adminClient();
  const read = await admin.rpc("public_share_link", { link_id: id });
  if (read.error) {
    console.error("Could not read a share link", read.error.message);
    return answer({ ok: false }, 503);
  }
  const row = (Array.isArray(read.data) ? read.data[0] : null) as Record<string, unknown> | null;
  const view = publicShareView(row);
  if (!row || !view) return gone();

  if (url.searchParams.get("picture") !== "1") {
    const link = Object.fromEntries(PUBLIC_SHARE_FIELDS.map((f) => [f, row[f] ?? null]));
    return answer({ ok: true, link });
  }
  const file = await admin.storage.from(SHARE_CARD_BUCKET).download(view.imagePath);
  if (file.error || !file.data) return gone();
  return new Response(file.data, { status: 200, headers: { ...HEADERS, "Content-Type": "image/jpeg" } });
});
