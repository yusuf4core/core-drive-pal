// With FUNCTIONS=local, calls to /functions/v1/<name> go to that function served on this machine
// (bun run functions:local, ports in supabase/functions-local/ports.json) instead of the deployed one. Everything
// else (database, auth, storage) is still the linked project.
import ports from "../../../supabase/functions-local/ports.json";

export const functionsLocal = process.env["FUNCTIONS"] === "local";
/** Matches FUNCTIONS_PORT_OFFSET given to supabase/functions-local/serve.ts. */
const offset = Number(process.env["FUNCTIONS_PORT_OFFSET"] ?? 0) || 0;

export const functionsFetch: typeof fetch = Object.assign(
  (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const match = functionsLocal ? /\/functions\/v1\/([a-z-]+)(.*)$/.exec(url) : null;
    const base = match ? (ports as Record<string, number>)[match[1]!] : undefined;
    const port = base ? base + offset : undefined;
    if (!port) return fetch(input, init);
    const local = `http://127.0.0.1:${port}/${match![1]}${match![2]}`;
    return input instanceof Request ? fetch(new Request(local, input), init) : fetch(local, init);
  },
  { preconnect: fetch.preconnect },
);
