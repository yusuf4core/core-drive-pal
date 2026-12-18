// Connects pg_cron to the push-send edge function. Makes a fresh random shared secret and puts it in two places:
// the function's secrets (PUSH_SEND_SECRET) and Supabase Vault (push_send_secret, with push_send_url beside it), where
// private.push_tick reads it every minute. The secret is never printed or written to disk. Running it again rotates it.
//
// Usage: bun run push:cron
// Env: SUPABASE_URL, SUPABASE_PROJECT_REF, SUPABASE_ACCESS_TOKEN.
import { env, management, sql } from "./management";

const bytes = crypto.getRandomValues(new Uint8Array(32));
const secret = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const target = `${env("SUPABASE_URL").replace(/\/$/, "")}/functions/v1/push-send`;
const literal = (s: string) => `'${s.replace(/'/g, "''")}'`;

// The function first, so the cron never sends a secret the function does not know yet.
await management("/secrets", { method: "POST", body: JSON.stringify([{ name: "PUSH_SEND_SECRET", value: secret }]) });

for (const [name, value] of [["push_send_url", target], ["push_send_secret", secret]] as const) {
  await sql(`
    do $$
    declare existing uuid;
    begin
      select id into existing from vault.secrets where name = ${literal(name)};
      if existing is null then perform vault.create_secret(${literal(value)}, ${literal(name)});
      else perform vault.update_secret(existing, ${literal(value)}); end if;
    end $$;`);
}

const [job] = await sql<{ jobname: string; schedule: string; active: boolean }>(`select jobname, schedule, active from cron.job where jobname = 'push-send'`);
console.log(job ? `push-send runs ${job.schedule === "* * * * *" ? "every minute" : job.schedule}${job.active ? "" : " (paused)"}, calling ${target}.` : "No push-send cron job: apply the migrations first.");
