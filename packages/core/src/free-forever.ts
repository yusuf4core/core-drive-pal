// The Free forever list (spec v2, Pricing): what is never paywalled. Shown in onboarding on the plan screen, and the
// same lines go in the store listing (docs/store-listing.md, checked by the tests). Pure.
//
// The welcome screen’s FREE_LINE stays “Free to use. No card needed.”: it speaks for the whole app, which will have
// 4Core Plus. This list speaks only for these features, which never move behind Plus.
import { t } from "./i18n.ts";

export const FREE_FOREVER_IDS = ["barcode", "logging", "plans", "logger", "social"] as const;
export type FreeForeverId = (typeof FREE_FOREVER_IDS)[number];

export function freeForever() {
  return {
    title: t("plan:freeForever.title"),
    items: FREE_FOREVER_IDS.map((id) => ({ id, label: t(`plan:freeForever.items.${id}`) })),
    footer: t("plan:freeForever.footer"),
  };
}
