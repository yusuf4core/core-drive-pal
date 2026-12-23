// A one-off request for the Squad screen to show a section, from somewhere that cannot rely on the `segment` route
// parameter: returning to the tabs with dismissTo leaves an already-open Squad screen with its old parameter, so a
// second inbox row would land on the first row's section. Each request is applied once, even when it asks for the
// same section as the last one, and is cleared when the Squad screen takes it. Nothing asks while the inbox is off.
import type { SquadSection } from "@4core/core/inbox";

let pending: SquadSection | null = null;
const listeners = new Set<(section: SquadSection) => void>();

/** Asks Squad to show a section: at once if it is open, else when it next opens. */
export function requestSquadSection(section: SquadSection): void {
  pending = section;
  for (const listener of listeners) listener(section);
}

/** The Squad screen's side: calls `show` with each request, including one made before it opened. */
export function takeSquadSections(show: (section: SquadSection) => void): () => void {
  const listener = (section: SquadSection) => {
    pending = null;
    show(section);
  };
  listeners.add(listener);
  if (pending !== null) listener(pending);
  return () => {
    listeners.delete(listener);
  };
}

/** For tests: forget any request. */
export function resetSquadSections(): void {
  pending = null;
  listeners.clear();
}
