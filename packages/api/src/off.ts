// Open Food Facts lookups. The mapping is pure and tested in packages/core/src/open-food-facts.ts.
import type { FoodItem } from "@4core/core/foods";
import { OFF_USER_AGENT, offProductUrl, offSearchUrl, parseOffProductResponse, parseOffSearchResponse } from "@4core/core/open-food-facts";

async function getJson(url: string, timeoutMs: number, signal?: AbortSignal): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(url, { headers: { "User-Agent": OFF_USER_AGENT }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`Open Food Facts answered ${res.status}.`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** The product for a barcode, or null when Open Food Facts does not know it. Throws when it cannot be reached. */
export async function lookupOffBarcode(barcode: string, opts: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<FoodItem | null> {
  const clean = barcode.replace(/\D/g, "");
  if (!clean) return null;
  return parseOffProductResponse(await getJson(offProductUrl(clean), opts.timeoutMs ?? 6000, opts.signal), clean);
}

/** UK products matching a search. Throws when Open Food Facts cannot be reached. */
export async function searchOff(query: string, opts: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<FoodItem[]> {
  if (!query.trim()) return [];
  return parseOffSearchResponse(await getJson(offSearchUrl(query), opts.timeoutMs ?? 6000, opts.signal));
}
