import { UK_FOODS, searchLocalFoods, type FoodItem } from "@4core/core/foods";
import { lookupOffBarcodeServer, searchOffServer } from "./foods.functions";

// Pure food data and maths live in @4core/core/foods. This file adds the live Open Food Facts lookups.
export * from "@4core/core/foods";

export async function searchFoods(
  query: string,
  offline: boolean,
  signal?: AbortSignal,
): Promise<{ items: FoodItem[]; source: "live" | "offline" }> {
  const local = searchLocalFoods(query);
  if (offline || !query.trim()) return { items: local, source: "offline" };

  try {
    const res = await Promise.race([
      searchOffServer({ data: { query: query.trim() } }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000)),
    ]);
    if (signal?.aborted) return { items: local, source: "offline" };
    const remote: FoodItem[] = res.items;
    if (remote.length === 0) return { items: local, source: "offline" };
    const seen = new Set(local.slice(0, 4).map((x) => x.name.toLowerCase()));
    const merged = [...local.slice(0, 4), ...remote.filter((x) => !seen.has(x.name.toLowerCase()))];
    return { items: merged.slice(0, 20), source: "live" };
  } catch {
    return { items: local, source: "offline" };
  }
}

export async function lookupBarcode(
  barcode: string,
  offline: boolean,
): Promise<{ item: FoodItem | null; source: "live" | "offline" }> {
  const clean = barcode.replace(/\D/g, "");
  if (!clean) return { item: null, source: "offline" };
  const localHit = UK_FOODS.find((f) => f.barcode === clean) ?? null;
  if (offline) return { item: localHit, source: "offline" };

  try {
    const res = await Promise.race([
      lookupOffBarcodeServer({ data: { barcode: clean } }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000)),
    ]);
    if (res.item) return { item: res.item, source: "live" };
    return { item: localHit, source: "offline" };
  } catch {
    return { item: localHit, source: "offline" };
  }
}