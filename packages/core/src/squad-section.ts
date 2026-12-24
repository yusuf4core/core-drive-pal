// Which section the Squad screen shows (Feed, League, Friends or Groups) when three things can ask for one: the
// member's own tap on the switch, a notifications inbox row (a request), and the route's `segment` parameter (a push
// tap or a link).
//
// The rule: the latest request or pick wins. The parameter only counts when it brings a value it has not brought
// before. A route keeps its old parameter after the member or the inbox moves on (going back to an open Squad screen,
// or the screen drawing again after a text size change), and that old value must never pull the screen back.

export type SquadSection = "feed" | "league" | "friends" | "groups";

export const SQUAD_SECTIONS: readonly SquadSection[] = ["feed", "league", "friends", "groups"];

export type SquadSectionState = {
  /** The section on show. */
  section: SquadSection;
  /** The last `segment` parameter that was applied, so the same one is not applied again. */
  param: SquadSection | null;
};

export type SquadSectionEvent =
  | { kind: "pick"; section: SquadSection }
  | { kind: "request"; section: SquadSection }
  | { kind: "param"; value: string | undefined | null };

export const SQUAD_SECTION_START: SquadSectionState = { section: "feed", param: null };

export function isSquadSection(value: unknown): value is SquadSection {
  return typeof value === "string" && (SQUAD_SECTIONS as readonly string[]).includes(value);
}

/** The state after one event. Returns the same object when nothing changes. */
export function squadSectionStep(state: SquadSectionState, event: SquadSectionEvent): SquadSectionState {
  if (event.kind === "pick" || event.kind === "request") {
    return event.section === state.section ? state : { ...state, section: event.section };
  }
  // A missing or unknown parameter changes nothing, and does not forget the last one: a route that drops its
  // parameter and then shows the old one again must not count as a new link.
  if (!isSquadSection(event.value) || event.value === state.param) return state;
  return { section: event.value, param: event.value };
}
