// The 6-digit sign-up code, without reading any mailbox: the admin API makes a fresh code for this unconfirmed account
// (the code in the email stops working), and marks the account as test data, so moderation and analytics skip it.
// Env: SUPABASE_URL, SUPABASE_SECRET_KEY (from MAESTRO_SUPABASE_URL and MAESTRO_SUPABASE_SECRET_KEY), EMAIL, PASSWORD.
const headers = { apikey: SUPABASE_SECRET_KEY, Authorization: "Bearer " + SUPABASE_SECRET_KEY, "Content-Type": "application/json" };
const made = http.post(SUPABASE_URL + "/auth/v1/admin/generate_link", { headers: headers, body: JSON.stringify({ type: "signup", email: EMAIL, password: PASSWORD }) });
if (!made.ok) throw new Error("generate_link failed: " + made.status + " " + made.body);
const link = json(made.body);
const code = link.email_otp || (link.properties && link.properties.email_otp);
const id = link.id || (link.user && link.user.id);
if (!code || !id) throw new Error("generate_link gave no code");
const marked = http.put(SUPABASE_URL + "/auth/v1/admin/users/" + id, { headers: headers, body: JSON.stringify({ app_metadata: { test_data: true, e2e: true } }) });
if (!marked.ok) throw new Error("Could not mark the account as test data: " + marked.status);
output.code = code;
