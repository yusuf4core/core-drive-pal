// The plan or template being edited, held in memory while the editor and its add-exercise sheet are open. The
// rules for each change live in packages/core/src/plan-editor.ts. A template is edited as a plan with one session.
import type { Programme } from "@4core/core/programmes";
import { useSyncExternalStore } from "react";

export type Draft =
  | { kind: "plan"; programme: Programme; dirty: boolean }
  | { kind: "template"; templateId: string | null; programme: Programme; dirty: boolean };

let draft: Draft | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

type NewDraft = { kind: "plan"; programme: Programme } | { kind: "template"; templateId: string | null; programme: Programme };

export function beginDraft(next: NewDraft): void {
  draft = { ...next, dirty: false } as Draft;
  emit();
}

export function getDraft(): Draft | null {
  return draft;
}

export function updateDraft(change: (p: Programme) => Programme): void {
  if (!draft) return;
  draft = { ...draft, programme: change(draft.programme), dirty: true };
  emit();
}

export function endDraft(): void {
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
