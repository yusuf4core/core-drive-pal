// POST with the user's access token. Returns all of the user's data as JSON. Reads run as the user, so RLS applies.
import { adminClient, caller, corsHeaders, json, SHARE_CARD_BUCKET, USER_BUCKETS, USER_TABLES, userClient } from "../_shared/http.ts";
import { t, speaks } from "../_shared/i18n.ts";

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await caller(req);
  if (!me) return json({ error: t("errors:server.signInExport") }, 401);
  const db = userClient(me.token);

  const tables: Record<string, unknown[]> = {};
  for (const [table, owner, order = "created_at", tiebreak = "id"] of USER_TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(table).select("*").eq(owner, me.id).order(order).order(tiebreak).range(from, from + 999);
      if (error) return json({ error: t("errors:server.exportFailed") }, 500);
      rows.push(...data);
      if (data.length < 1000) break;
    }
    tables[table] = rows;
  }

  // Files (avatar and progress photos) are listed with links that work for one hour.
  const admin = adminClient();
  const files: Array<{ bucket: string; path: string; url: string | null }> = [];
  for (const bucket of USER_BUCKETS) {
    const { data } = await admin.storage.from(bucket).list(me.id, { limit: 1000 });
    for (const f of data ?? []) {
      const path = `${me.id}/${f.name}`;
      const { data: signed } = await admin.storage.from(bucket).createSignedUrl(path, 3600);
      files.push({ bucket, path, url: signed?.signedUrl ?? null });
    }
  }

  // Share card pictures (share_links) while the link is live, with links that work for one hour (the bucket is private).
  for (const link of (tables["share_links"] ?? []) as Array<{ image_path: string; deleted_at: string | null }>) {
    if (link.deleted_at) continue;
    const { data: signed } = await admin.storage.from(SHARE_CARD_BUCKET).createSignedUrl(link.image_path, 3600);
    files.push({ bucket: SHARE_CARD_BUCKET, path: link.image_path, url: signed?.signedUrl ?? null });
  }

  const { data: user } = await admin.auth.admin.getUserById(me.id);
  return json({
    exportedAt: new Date().toISOString(),
    account: { id: me.id, email: user.user?.email ?? null, createdAt: user.user?.created_at ?? null },
    tables,
    files,
  });
}));
