// Cloudflare Pages Function: GET app.4corefuel.com/s/<id>/picture, a public share link's card picture
// (respondPicture in share-page.mjs). Only while the link is live and the server switch is on; cached for a minute.
// Settings (Pages > Settings > Variables, not secret): SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
import { respondPicture } from "../../../share-page.mjs";

export const onRequestGet = ({ params, env }) => respondPicture({ id: params.id, env });
export const onRequestHead = onRequestGet;
