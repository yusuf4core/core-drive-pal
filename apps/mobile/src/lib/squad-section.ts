// The Squad screen's section (Feed, League, Friends or Groups), kept outside the screen so it outlives a redraw.
// Three things move it: the member's tap on the switch, a notifications inbox row, and the route's `segment` parameter
// (a push tap or a link). Which one wins is squadSectionStep in packages/core/src/squad-section.ts: the latest tap or
// row, and the parameter only when it brings a new value. Cleared on sign-out (lib/auth.tsx).
import { SQUAD_SECTION_START, squadSectionStep, type SquadSection, type SquadSectionEvent } from "@4core/core/squad-section";
import { useSyncExternalStore } from "react";

let state = SQUAD_SECTION_START;
const listeners = new Set<() => void>();

function step(event: SquadSectionEvent): void {
  const next = squadSectionStep(state, event);
  if (next === state) return;
  state = next;
  for (const listener of listeners) listener();
}

/** A notifications inbox row asks for its section. */
export function requestSquadSection(section: SquadSection): void {
  step({ kind: "request", section });
}

/** The member taps a section on the switch. */
export function pickSquadSection(section: SquadSection): void {
  step({ kind: "pick", section });
}

/** The Squad route's `segment` parameter, each time the screen sees it. */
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

export function useSquadSection(): SquadSection {
  return useSyncExternalStore(subscribeSquadSection, squadSectionNow);
}

/** Back to the feed, with no parameter remembered: on sign-out, so the next member starts afresh. */
export function resetSquadSections(): void {
  state = SQUAD_SECTION_START;
  for (const listener of listeners) listener();
}
