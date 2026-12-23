// "Trained with" labels as a query the phone can save. The query cache is saved as JSON (lib/query-client.ts), and
// JSON writes a Map as {}, so a restored Map is an empty object with no .get: History crashed on the first open after
// a restart. The query holds plain [id, label] pairs, and select builds the Map each screen reads. A copy saved by an
// older version ({}) reads as no labels until the fresh read lands, so no saved copy needs dropping.
// No React Native here, so tests/saved-shapes.test.ts can put it through a real save and restore.
export type TogetherLabel = { names: string[]; others: number };
export type LabelPairs = [string, TogetherLabel][];

/** The labels as the query stores them: pairs, which survive JSON. */
export async function labelPairs(read: Promise<ReadonlyMap<string, TogetherLabel>>): Promise<LabelPairs> {
  return [...(await read).entries()];
}

/** The Map a screen reads, from pairs or from anything an older version saved. */
export function labelMap(saved: unknown): Map<string, TogetherLabel> {
  return new Map(Array.isArray(saved) ? (saved as LabelPairs) : []);
}

/** A labels query's options: what it saves, and what screens get. */
export function labelsQueryOptions(queryKey: readonly unknown[], read: () => Promise<ReadonlyMap<string, TogetherLabel>>) {
  return { queryKey, queryFn: () => labelPairs(read()), select: labelMap };
}
