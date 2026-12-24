// How the app keeps what it last loaded when a refresh fails (no signal, the server out of reach): the reads the root
// layout checks before it chooses a screen, and what goes into the saved copy of the cache. The rules are in core
// (signedInLookupFailed, saved-cache); this is the wiring, kept free of React Native so it is tested as it runs.
import { NoProfileError } from "@4core/api";
import { isHistoryQueryKey, savedWithFirstPageOnly } from "@4core/core/history-pages";
import type { SignedInRead } from "@4core/core/onboarding-flow";
import { keepsLastAnswer, savedAsLastAnswer } from "@4core/core/saved-cache";
import type { DehydratedState, Query } from "@tanstack/react-query";

type Read = { isError: boolean; data: unknown };

/** Whether a read has an answer to show: loaded, or loaded once with its latest refresh failed. */
export function hasAnswer(read: { data: unknown }): boolean {
  return read.data !== undefined;
}

/** The root layout's profile and plan reads, for signedInLookupFailed. No plan kept is nothing to go on. */
export function signedInReads(profile: Read, plan: Read): SignedInRead[] {
  return [
    { failed: profile.isError, kept: profile.data != null },
    { failed: plan.isError, kept: plan.data != null },
  ];
}

/** An account with no profile is the server's answer, not a lost connection: never saved as the old profile. */
export function isServerAnswer(error: unknown): boolean {
  return error instanceof NoProfileError;
}

/** Which reads go into the saved copy: every read with an answer, even after a failed refresh. */
export const dehydrateOptions = { shouldDehydrateQuery: (query: Query) => keepsLastAnswer(query.state) };

/**
 * The saved copy as written: only the first page of workout history (so it never grows as the member scrolls), and a
 * read whose refresh failed saved as its last answer.
 */
export function serializeSavedCache(client: { timestamp: number; buster: string; clientState: DehydratedState }): string {
  const queries = savedAsLastAnswer(savedWithFirstPageOnly(client.clientState.queries, isHistoryQueryKey), isServerAnswer);
  return JSON.stringify({ ...client, clientState: { ...client.clientState, queries } });
}
