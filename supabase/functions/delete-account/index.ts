// POST with the user's access token. Deletes their files, then the auth user, which cascades to every row they own.
import { adminClient, caller, corsHeaders, json, USER_BUCKETS, USER_TABLES } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await caller(req);
  if (!me) return json({ error: "Sign in to delete your account." }, 401);
  const admin = adminClient();

  // Files first: storage objects do not cascade from auth.users.
  let filesDeleted = 0;
  for (const bucket of USER_BUCKETS) {
    const { data: files, error } = await admin.storage.from(bucket).list(me.id, { limit: 1000 });
    if (error) return json({ error: "Could not delete your files. Nothing was deleted." }, 500);
    if (files.length) {
      const { error: removeError } = await admin.storage.from(bucket).remove(files.map((f) => `${me.id}/${f.name}`));
      if (removeError) return json({ error: "Could not delete your files. Nothing else was deleted." }, 500);
      filesDeleted += files.length;
    }
  }

  // Every table references auth.users with on delete cascade, so this removes all their rows.
  const { error } = await admin.auth.admin.deleteUser(me.id);
  if (error) return json({ error: "Could not delete your account. Try again." }, 500);

  // Confirm nothing is left behind.
  const leftovers: string[] = [];
  for (const [table, owner] of USER_TABLES) {
    const { count } = await admin.from(table).select("*", { count: "exact", head: true }).eq(owner, me.id);
    if (count) leftovers.push(table);
  }
  return json({ deleted: true, filesDeleted, leftovers });
});
