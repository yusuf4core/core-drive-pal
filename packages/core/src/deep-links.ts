// Links into the app from outside it: a group invite, a friend invite or a Squad post. On a cold start the app is
// still working out where a member belongs, so a link is kept and opened once they reach the tabs. This reads a link,
// in any of its forms, into what it opens.
import { parseGroupCode } from "./groups.ts";
import { parseFriendCode } from "./squad.ts";

export type DeepLink = { kind: "group"; code: string } | { kind: "invite"; code: string } | { kind: "post"; id: string } | { kind: "collection"; id: string };

/** The longest collection id a link may carry: the longest real one is 19 characters, so this leaves room. */
export const COLLECTION_ID_MAX = 40;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A link is outside input: a bad escape such as "%E0%A4%A" makes it not ours, never an error. */
export function safeDecode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

/**
 * Reads https://app.4corefuel.com/group/<code>, fourcore://group/<code> and /group/<code> (and the same for invite),
 * and a post as https://app.4corefuel.com/post/<id>, fourcore://post/<id>, /squad/post/<id> or /post/<id>. Anything
 * else is null and left to the router. A collection, fourcore://collections/<id> or /collections/<id>, is read too; the
 * app keeps it only while collections are switched on. Never throws, whatever it is given.
 */
export function parseDeepLink(raw: unknown): DeepLink | null {
  if (typeof raw !== "string") return null;
  try {
    return readLink(raw);
  } catch {
    return null;
  }
}

const linkPath = (raw: string) =>
  raw
    .trim()
    .replace(/^https?:\/\/app\.4corefuel\.com/i, "")
    .replace(/^fourcore:\/\//i, "/")
    .replace(/[?#].*$/, "")
    .replace(/\/+/g, "/");

/**
 * Whether a link opens the app at its start, Today: fourcore:/// (what a tap on the home-screen widget opens), or a
 * bare /. Such a link, while the app is open on another screen, goes back to the Today tab rather than adding a
 * second Today on top (+native-intent.tsx). Never throws.
 */
export function isHomeLink(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  try {
    const t = raw.trim();
    if (!/^(fourcore:\/\/|\/)/i.test(t)) return false;
    return linkPath(t).split("/").filter(Boolean).length === 0;
  } catch {
    return false;
  }
}

function readLink(raw: string): DeepLink | null {
  const path = linkPath(raw);
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 2 && parts[0] === "group") {
    const part = safeDecode(parts[1]!);
    const code = part === null ? null : parseGroupCode(part);
    return code ? { kind: "group", code } : null;
  }
  if (parts.length === 2 && parts[0] === "invite") {
    const part = safeDecode(parts[1]!);
    const code = part === null ? null : parseFriendCode(part);
    return code ? { kind: "invite", code } : null;
  }
  if (parts.length === 2 && parts[0] === "collections") {
    const slug = safeDecode(parts[1]!)?.toLowerCase();
    return slug && slug.length <= COLLECTION_ID_MAX && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? { kind: "collection", id: slug } : null;
  }
  // A post id is read as it stands, as before: an escaped id is not a UUID, so it is not ours.
  const id = parts.length === 3 && parts[0] === "squad" && parts[1] === "post" ? parts[2] : parts.length === 2 && parts[0] === "post" ? parts[1] : null;
  return id && UUID.test(id) ? { kind: "post", id: id.toLowerCase() } : null;
}

/** The link to a Squad post. Without the app the page says only to open 4Core: posts are private to friends. */
export const postLink = (id: string) => `https://app.4corefuel.com/post/${id.toLowerCase()}`;

/** Where a link opens, over its tab (`deepLinkBase`): the route and its params. */
export type DeepLinkRoute =
  | { pathname: "/collections/[id]"; params: { id: string } }
  | { pathname: "/squad/group/join"; params: { code: string } }
  | { pathname: "/squad/add"; params: { code: string } }
  | { pathname: "/squad/post/[id]"; params: { id: string } };
export function deepLinkRoute(link: DeepLink): DeepLinkRoute {
  switch (link.kind) {
    case "group":
      return { pathname: "/squad/group/join", params: { code: link.code } };
    case "invite":
      return { pathname: "/squad/add", params: { code: link.code } };
    case "post":
      return { pathname: "/squad/post/[id]", params: { id: link.id } };
    case "collection":
      return { pathname: "/collections/[id]", params: { id: link.id } };
  }
}

/** The tab a link opens over, so closing it leaves somewhere to be: Today for a collection, Squad for the rest. */
export function deepLinkBase(link: DeepLink): "/" | "/squad" {
  return link.kind === "collection" ? "/" : "/squad";
}
