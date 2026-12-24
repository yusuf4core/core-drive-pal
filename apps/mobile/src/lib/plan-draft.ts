// The plan or template being edited, held in memory while the editor and its add-exercise sheet are open. The
// rules for each change live in packages/core/src/plan-editor.ts. A template is edited as a plan with one session.
import type { Programme } from "@4core/core/programmes";
import { useSyncExternalStore } from "react";

/** `opened` is the plan as the draft began: the editor’s Worth a look shows only what changed since (plan-editor.ts). */
export type Draft =
  | { kind: "plan"; programme: Programme; opened: Programme; dirty: boolean }
  | { kind: "template"; templateId: string | null; programme: Programme; opened: Programme; dirty: boolean };

let draft: Draft | null = null;
let token = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

type NewDraft = { kind: "plan"; programme: Programme } | { kind: "template"; templateId: string | null; programme: Programme };

/** Starts a draft. Returns its token, so the screen that started it can end only its own. */
export function beginDraft(next: NewDraft): number {
  draft = { ...next, opened: next.programme, dirty: false } as Draft;
  token += 1;
  emit();
  return token;
}

/** The token of the draft open now, for a screen that edits a draft another screen began. */
export function draftToken(): number {
  return token;
}

export function getDraft(): Draft | null {
  return draft;
}

export function updateDraft(change: (p: Programme) => Programme): void {
  if (!draft) return;
  draft = { ...draft, programme: change(draft.programme), dirty: true };
  emit();
}

/**
 * Ends the draft. With a token, only if it is still the draft that token started: a screen closing late must not
 * clear the one the next screen just opened.
 */
export function endDraft(own?: number): void {
  if (own !== undefined && own !== token) return;
  draft = null;
  emit();
}

export function useDraft(): Draft | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => draft,
  );
}
