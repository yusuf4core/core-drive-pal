// Connects pg_cron to the connections function's Strava sweep, which finishes Strava removals for members who never
// open the app again. Makes a fresh random shared secret and puts it in two places: the function's secrets
// (STRAVA_SWEEP_SECRET) and Supabase Vault (strava_sweep_secret, with strava_sweep_url beside it), where
// private.strava_sweep_tick reads it every hour. The secret is never printed or written to disk. Running it again
// rotates it. Run from main, after the migration and the connections function are deployed.
//
// Usage: bun run strava:cron
// Env: SUPABASE_URL, SUPABASE_PROJECT_REF, SUPABASE_ACCESS_TOKEN.
import { env, management, sql } from "./management";

const bytes = crypto.getRandomValues(new Uint8Array(32));
const secret = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const target = `${env("SUPABASE_URL").replace(/\/$/, "")}/functions/v1/connections/strava/sweep`;
const literal = (s: string) => `'${s.replace(/'/g, "''")}'`;

// The function first, so the cron never sends a secret the function does not know yet.
await management("/secrets", { method: "POST", body: JSON.stringify([{ name: "STRAVA_SWEEP_SECRET", value: secret }]) });

for (const [name, value] of [["strava_sweep_url", target], ["strava_sweep_secret", secret]] as const) {
  await sql(`
    do $$
    declare existing uuid;
    begin
      select id into existing from vault.secrets where name = ${literal(name)};
      if existing is null then perform vault.create_secret(${literal(value)}, ${literal(name)});
      else perform vault.update_secret(existing, ${literal(value)}); end if;
    end $$;`);
}

const [job] = await sql<{ jobname: string; schedule: string; active: boolean }>(`select jobname, schedule, active from cron.job where jobname = 'strava-sweep'`);
console.log(job ? `strava-sweep runs ${job.schedule}${job.active ? "" : " (paused)"}, calling ${target}.` : "No strava-sweep cron job: apply the migrations first.");
