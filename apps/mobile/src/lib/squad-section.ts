// The Squad screen's section (Feed, League, Friends or Groups) while the notifications inbox is on, kept outside the
// screen so it outlives a redraw. Three things move it: the member's tap on the switch, an inbox row or a push tap (a
// request), and the route's `segment` parameter (a link). Which one wins is squadSectionStep in
// packages/core/src/squad-section.ts: the latest tap, row or push, and the parameter only when it brings a new value.
// Cleared on sign-out (lib/auth.tsx).
//
// With FEATURES.notificationsInbox off none of this runs: useInboxSquadSection gives null, so the Squad screen keeps
// main's own section state, and openSquadPush does nothing, so a push tap opens Squad exactly as on main.
import { inboxSquadSection } from "@4core/core/inbox";
import { SQUAD_SECTION_START, squadSectionStep, type SquadSection, type SquadSectionEvent } from "@4core/core/squad-section";
import { router } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";
import { FEATURES } from "./features";

let state = SQUAD_SECTION_START;
const listeners = new Set<() => void>();

function step(event: SquadSectionEvent): void {
  const next = squadSectionStep(state, event);
  if (next === state) return;
  state = next;
  for (const listener of listeners) listener();
}

/** An inbox row or a push tap asks for its section. */
export function requestSquadSection(section: SquadSection): void {
  step({ kind: "request", section });
}

/** The member taps a section on the switch. */
export function pickSquadSection(section: SquadSection): void {
  step({ kind: "pick", section });
}

/** The Squad route's `segment` parameter, each time the screen sees it change. */
export function squadSectionParam(value: string | undefined): void {
  step({ kind: "param", value });
}

export function squadSectionNow(): SquadSection {
  return state.section;
}

export function subscribeSquadSection(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Back to the feed, with no parameter remembered: on sign-out, so the next member starts afresh. */
export function resetSquadSections(): void {
  state = SQUAD_SECTION_START;
  for (const listener of listeners) listener();
}

export type InboxSquadSection = { segment: SquadSection; pick: (section: SquadSection) => void } | null;

function useStoredSection(opened: string | undefined): InboxSquadSection {
  const segment = useSyncExternalStore(subscribeSquadSection, squadSectionNow);
  useEffect(() => squadSectionParam(opened), [opened]);
  return { segment, pick: pickSquadSection };
}

function mainSection(): InboxSquadSection {
  return null;
}

/**
 * The Squad screen's section from the store, or null with the inbox off, when the screen keeps its own state as on
 * main. Chosen once from a build-time flag, so the screen calls the same hooks on every render.
 */
export const useInboxSquadSection: (opened: string | undefined) => InboxSquadSection = FEATURES.notificationsInbox ? useStoredSection : mainSection;

/**
 * A tapped push to Squad, with the inbox on: ask for its section and go to plain /squad, as an inbox row does, so a tap
 * always lands on its own section. Returns false, having done nothing, for any other path or with the inbox off.
 */
export function openSquadPush(path: string, on: boolean = FEATURES.notificationsInbox): boolean {
  if (!on) return false;
  const section = inboxSquadSection(path);
  if (!section) return false;
  requestSquadSection(section);
  router.navigate("/squad");
  return true;
}
