// Deletes the throwaway accounts the flows made: only those marked e2e by email-code.js, with a delivered+4core-e2e-
// address at resend.dev. Runs before the tests (anything a cancelled run left) and after them.
// Env: MAESTRO_SUPABASE_URL, MAESTRO_SUPABASE_SECRET_KEY. Node 18 or later, no packages.
const url = process.env.MAESTRO_SUPABASE_URL;
const key = process.env.MAESTRO_SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.log("MAESTRO_SUPABASE_URL or MAESTRO_SUPABASE_SECRET_KEY is not set: nothing to clean up.");
  process.exit(0);
}
const headers = { apikey: key, Authorization: `Bearer ${key}` };
const ours = (u) => u.app_metadata?.e2e === true && u.app_metadata?.test_data === true && /^delivered\+4core-e2e-[a-z0-9]+@resend\.dev$/.test(u.email ?? "");
const found = [];
for (let page = 1; ; page++) {
  const res = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
  if (!res.ok) throw new Error(`Listing users failed: ${res.status}`);
  const { users } = await res.json();
  found.push(...users.filter(ours));
  if (users.length < 200) break;
}
// Unconfirmed sign-ups from a run that stopped before email-code.js are not marked: they hold no data, and Supabase
// removes unconfirmed accounts on its own schedule.
for (const u of found) {
  const res = await fetch(`${url}/auth/v1/admin/users/${u.id}`, { method: "DELETE", headers });
  if (!res.ok) throw new Error(`Deleting a test account failed: ${res.status}`);
}
console.log(`Deleted ${found.length} end-to-end test account(s).`);
