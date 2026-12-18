// A short trail of saves, route changes, guard redirects and auth events, to catch the rare jump to Today after
// saving a food. Development builds print each crumb to the Metro log, and warn (with the trail) when a save is
// followed by a move to another tab that no tab press asked for.
import { t } from "@/lib/i18n";

type Crumb = { at: number; event: string; data?: Record<string, unknown> };

const MAX = 60;
// A route change this soon after a save counts as part of it.
const AFTER_SAVE_MS = 5000;

const trail: Crumb[] = [];
let lastSave: { at: number; what: string; tab: string | null } | null = null;
let currentTab: string | null = null;
let tabPressedAt = 0;

function push(event: string, data?: Record<string, unknown>) {
  const c: Crumb = { at: Date.now(), event, ...(data ? { data } : {}) };
  trail.push(c);
  if (trail.length > MAX) trail.shift();
  if (__DEV__) {
    const since = lastSave && c.at - lastSave.at < AFTER_SAVE_MS ? t("screens:lib.breadcrumbs.msAfterSave", { value: c.at - lastSave.at }) : "";
    console.log(`[crumb] ${event}${since}`, data ? JSON.stringify(data) : "");
  }
}

/** Records something that happened, such as an auth event or a guard redirect. */
export function crumb(event: string, data?: Record<string, unknown>) {
  push(event, data);
}

/** Records a save (food, water, sleep or a meal) and the tab it was made from. */
export function crumbSave(what: string) {
  lastSave = { at: Date.now(), what, tab: currentTab };
  push(`save:${what}`, { tab: currentTab });
}

/** Records a tab press, so a tab change the member asked for is not reported. */
export function crumbTabPress(tab: string) {
  tabPressedAt = Date.now();
  push("tab-press", { tab });
}

/** Records a route change, given the router’s segments. */
export function crumbRoute(segments: readonly string[]) {
  const path = segments.join("/");
  const tab = segments[0] === "(tabs)" ? (segments[1] ?? null) : null;
  push("route", { path });
  if (!tab) return;
  const previous = currentTab;
  currentTab = tab;
  const save = lastSave;
  if (!save || !save.tab || tab === save.tab || tab === previous) return;
  const now = Date.now();
  if (now - save.at > AFTER_SAVE_MS || now - tabPressedAt < AFTER_SAVE_MS) return;
  // The jump we are hunting: a save, then a different tab, with no tab press in between.
  if (__DEV__) console.warn(`[crumb] Moved from ${save.tab} to ${tab} ${now - save.at} ms after save:${save.what}`, JSON.stringify(recentCrumbs(20)));
}

/** The newest crumbs, oldest first. */
export function recentCrumbs(count = MAX): Crumb[] {
  return trail.slice(-count);
}

/**
 * Logs each workout write as it starts, pauses, fails, retries and lands, with its time so far. Development only:
 * this is how a slow finish (XP that takes minutes) shows which write held it up.
 */
export function watchWorkoutWrites(client: { getMutationCache(): { subscribe(cb: (e: { type: string; mutation?: { options: { mutationKey?: readonly unknown[] }; state: { status: string; isPaused: boolean; failureCount: number; submittedAt: number } } }) => void): () => void } }) {
  if (!__DEV__) return;
  const last = new Map<unknown, string>();
  client.getMutationCache().subscribe((e) => {
    const m = e.mutation;
    const key = m?.options.mutationKey;
    if (!m || !key || key[0] !== "train") return;
    const state = `${m.state.status}${m.state.isPaused ? ":paused" : ""}${m.state.failureCount ? `:failed${m.state.failureCount}` : ""}`;
    if (last.get(m) === state) return;
    last.set(m, state);
    push(`write:${String(key[1])}`, { state, ms: m.state.submittedAt ? Date.now() - m.state.submittedAt : 0 });
  });
}
