// Open Food Facts: request URLs and the mapping from its product JSON to a FoodItem. Pure, so the fetch lives in
// packages/api and this is tested. Ported from the retired web demo (apps/web, in git history).
import type { FoodItem, Nutrients } from "./foods.ts";

const FIELDS = "code,product_name,brands,serving_size,serving_quantity,nutriments";
export const OFF_USER_AGENT = "4CoreFuelCompanion/1.0 (https://app.4corefuel.com)";

export function offProductUrl(barcode: string): string {
  return `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode.replace(/\D/g, ""))}.json?fields=${FIELDS}`;
}

export function offSearchUrl(query: string, pageSize = 20): string {
  return `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query.trim())}&search_simple=1&action=process&json=1&page_size=${pageSize}&countries_tags_en=united-kingdom&fields=${FIELDS}`;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r0 = (n: number) => Math.round(n);

function num(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function nutrients(nut: Record<string, unknown>, suffix: "_100g" | "_serving"): Nutrients {
  const g = (k: string) => num(nut[`${k}${suffix}`]);
  const kcal = g("energy-kcal") || g("energy-kj") / 4.184;
  return {
    kcal: r0(kcal),
    protein: r1(g("proteins")),
    carbs: r1(g("carbohydrates")),
    sugar: r1(g("sugars")),
    fat: r1(g("fat")),
    satFat: r1(g("saturated-fat")),
    fibre: r1(g("fiber")),
    sodium: Math.round((g("sodium") || g("salt") / 2.5) * 1000),
    potassium: Math.round(g("potassium") * 1000),
    caffeine: Math.round(g("caffeine") * 1000),
    creatine: 0,
  };
}

/** Open Food Facts serving text in our own units: "43.1 gram" and "250 millilitres" become "43.1 g" and "250 ml". */
export function tidyServingLabel(text: string): string {
  return text
    .trim()
    .replace(/(\d)\s*(?:grams?|gr)\b\.?/gi, "$1 g")
    .replace(/(\d)\s*millilit(?:re|er)s?\b\.?/gi, "$1 ml")
    .replace(/\s+/g, " ");
}

/** A FoodItem for an Open Food Facts product, or null when it has no name or no nutrition. */
export function parseOffProduct(raw: Record<string, unknown>, fallbackCode = ""): FoodItem | null {
  const name = typeof raw["product_name"] === "string" ? raw["product_name"].trim() : "";
  if (!name) return null;
  const code = typeof raw["code"] === "string" && raw["code"] ? raw["code"] : fallbackCode;
  const brand = typeof raw["brands"] === "string" ? (raw["brands"].split(",")[0]?.trim() ?? "") : "";
  const nut = (raw["nutriments"] && typeof raw["nutriments"] === "object" ? raw["nutriments"] : {}) as Record<string, unknown>;
  const per100g = nutrients(nut, "_100g");
  if (per100g.kcal === 0 && per100g.protein === 0 && per100g.carbs === 0 && per100g.fat === 0) return null;
  const servingGrams = num(raw["serving_quantity"]) || 100;
  const servingLabel = typeof raw["serving_size"] === "string" && raw["serving_size"].trim() ? tidyServingLabel(raw["serving_size"]) : `${servingGrams} g`;
  const perServing = num(nut["energy-kcal_serving"]) > 0 ? nutrients(nut, "_serving") : undefined;
  return {
    id: code ? `off-${code}` : `off-${name.toLowerCase().replace(/\W+/g, "-")}`,
    name,
    ...(brand ? { brand } : {}),
    ...(code ? { barcode: code } : {}),
    servingLabel,
    servingGrams,
    per100g,
    ...(perServing ? { perServing } : {}),
  };
}

export function parseOffProductResponse(json: unknown, barcode: string): FoodItem | null {
  const j = (json ?? {}) as { status?: number; product?: Record<string, unknown> };
  return j.status === 1 && j.product ? parseOffProduct(j.product, barcode) : null;
}

export function parseOffSearchResponse(json: unknown): FoodItem[] {
  const j = (json ?? {}) as { products?: Array<Record<string, unknown>> };
  return (j.products ?? []).map((p) => parseOffProduct(p)).filter((x): x is FoodItem => x !== null);
}
