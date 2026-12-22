import { describe, expect, it } from "bun:test";
import { deleteMyAccount, exportMyData } from "../src/account";
import type { Db } from "../src/client";

/** A client whose edge functions answer as given, recording what was called. */
function fake(answer: { data?: unknown; error?: unknown }) {
  const calls: string[] = [];
  const db = { functions: { invoke: async (name: string) => (calls.push(name), { data: answer.data ?? null, error: answer.error ?? null }) } } as unknown as Db;
  return { db, calls };
}
const refused = (body: unknown) => ({ context: { json: async () => body } });

describe("export my data", () => {
  it("calls export-data and returns the file's contents", async () => {
    const data = { exportedAt: "2026-12-12T10:00:00Z", account: { id: "u", email: "a@b.c", createdAt: null }, tables: { workouts: [] }, files: [] };
    const { db, calls } = fake({ data });
    expect(await exportMyData(db)).toEqual(data);
    expect(calls).toEqual(["export-data"]);
  });
  it("passes on the function's own refusal", async () => {
    const { db } = fake({ error: refused({ error: "Could not export workouts. Try again." }) });
    await expect(exportMyData(db)).rejects.toThrow("Could not export workouts. Try again.");
  });
  it("says offline when there is no answer", async () => {
    const { db } = fake({ error: new Error("Failed to fetch") });
    await expect(exportMyData(db)).rejects.toThrow(/offline/);
  });
  it("never blames the connection for anything else", async () => {
    const { db } = fake({ error: new Error("Edge Function returned a non-2xx status code") });
    await expect(exportMyData(db)).rejects.toThrow("That didn’t work. Try again in a moment.");
  });
});

describe("delete account", () => {
  it("calls delete-account and succeeds when nothing is left", async () => {
    const { db, calls } = fake({ data: { deleted: true, filesDeleted: 2, leftovers: [] } });
    await deleteMyAccount(db);
    expect(calls).toEqual(["delete-account"]);
  });
  it("fails when rows were left behind", async () => {
    const { db } = fake({ data: { deleted: true, leftovers: ["food_logs"] } });
    await expect(deleteMyAccount(db)).rejects.toThrow(/privacy@4corenutrition.com/);
  });
  it("passes on the function's own refusal", async () => {
    const { db } = fake({ error: refused({ error: "Could not delete your files. Nothing was deleted." }) });
    await expect(deleteMyAccount(db)).rejects.toThrow("Could not delete your files. Nothing was deleted.");
  });
});
