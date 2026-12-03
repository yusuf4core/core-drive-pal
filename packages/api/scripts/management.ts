// Supabase Management API helpers for scripts. Server side only: needs SUPABASE_ACCESS_TOKEN.
export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`);
  return value;
}

const API = "https://api.supabase.com/v1";

export async function management<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}/projects/${env("SUPABASE_PROJECT_REF")}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env("SUPABASE_ACCESS_TOKEN")}`, "Content-Type": "application/json", ...init.headers },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} failed with ${res.status}: ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Runs SQL against the linked database over HTTPS. Each call runs as one transaction. */
export function sql<T = Record<string, unknown>>(query: string): Promise<T[]> {
  return management<T[]>("/database/query", { method: "POST", body: JSON.stringify({ query }) });
}
