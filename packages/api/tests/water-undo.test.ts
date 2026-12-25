import { describe, expect, it } from "bun:test";
import type { Db } from "../src/client";
import { addWater } from "../src/logs";

/** A client that records the row each water upsert sends, and answers with it. */
function fake() {
  const sent: Array<{ row: Record<string, unknown>; onConflict: unknown }> = [];
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
    from(table: string) {
      expect(table).toBe("water_logs");
      return {
        upsert(row: Record<string, unknown>, opts: { onConflict?: string }) {
          sent.push({ row, onConflict: opts?.onConflict });
          return { select: () => ({ single: async () => ({ data: { logged_at: "server", ...row }, error: null }) }) };
        },
      };
    },
  } as unknown as Db;
  return { db, sent };
}

describe("addWater", () => {
  it("leaves the logged time to the server when none is given, as before", async () => {
    const { db, sent } = fake();
    await addWater(db, "2026-12-25", 250, { id: "a", sync: false });
    expect(sent).toEqual([{ row: { user_id: "me", logged_on: "2026-12-25", amount_ml: 250, id: "a" }, onConflict: "id" }]);
  });

  it("sends the entry's own logged time for an Undo, keyed by its id, so a replay updates the same row", async () => {
    const { db, sent } = fake();
    const at = "2026-12-25T18:23:00.000Z";
    await addWater(db, "2026-12-25", 500, { id: "b", loggedAt: at, sync: false });
    await addWater(db, "2026-12-25", 500, { id: "b", loggedAt: at, sync: false });
    expect(sent.map((s) => s.row)).toEqual([
      { user_id: "me", logged_on: "2026-12-25", amount_ml: 500, id: "b", logged_at: at },
      { user_id: "me", logged_on: "2026-12-25", amount_ml: 500, id: "b", logged_at: at },
    ]);
    expect(sent.every((s) => s.onConflict === "id")).toBe(true);
  });
});
