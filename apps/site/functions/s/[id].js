// Cloudflare Pages Function: GET app.4corefuel.com/s/<id>, a public share link's page (share-page.mjs).
// Pages runs files in functions/ for their own paths only; every other path stays a static file from dist.
// Settings (Pages > Settings > Variables, not secret): SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
import config from "../../site.config.json";
import { respond } from "../../share-page.mjs";

export const onRequestGet = ({ params, env }) => respond({ id: params.id, env, config });
// Link previews sometimes ask with HEAD first.
export const onRequestHead = onRequestGet;
