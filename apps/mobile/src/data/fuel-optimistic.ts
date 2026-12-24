// What a Fuel log write shows before the server answers, and how a failed one takes it back. registerFuelMutations
// (fuel.ts) adds the save itself and the refresh after it. Kept apart from fuel.ts, which needs the phone, so the tests
// run these on a real query client. The rule for two writes on one row is alreadyTakenBack in core.
import type { Tables } from "@4core/api";
import type { LogEntry } from "@4core/core/log";
import { alreadyTakenBack, savingBefore, takeBack, type RowWrite } from "@4core/core/optimistic";
import type { QueryClient } from "@tanstack/react-query";

type WaterRow = Tables<"water_logs">;

export const fuelKeys = {
  food: (uid: string) => [uid, "fuel", "food"] as const,
  water: (uid: string, day: string) => [uid, "fuel", "water", day] as const,
  savedMeals: (uid: string) => [uid, "fuel", "saved-meals"] as const,
  savedFoods: (uid: string) => [uid, "fuel", "saved-foods"] as const,
  sleep: (uid: string, day: string) => [uid, "fuel", "sleep", day] as const,
  watchReadiness: (uid: string, day: string) => [uid, "fuel", "watch-readiness", day] as const,
};

export type AddFoodVars = { uid: string; entries: LogEntry[]; ownFoods?: unknown[] };
export type EntryVars = { uid: string; entry: LogEntry };
export type WaterVars = { uid: string; row: WaterRow };

/** What a write keeps from its start: the earlier writes on its rows still saving then, and an edited row as it was. */
export type TakeBackContext = { overlap?: number[]; before?: LogEntry };

const upsertById = <T extends { id: string }>(list: T[] | undefined, items: T[]) => [...(list ?? []).filter((x) => !items.some((i) => i.id === x.id)), ...items];
const withoutId = <T extends { id: string }>(list: T[] | undefined, id: string) => (list ?? []).filter((x) => x.id !== id);

/** The rows a Fuel log write touches, read from what it was called with. */
function rowIdsOf(vars: unknown): string[] {
  const v = (vars ?? {}) as { entries?: { id: string }[]; entry?: { id: string }; row?: { id: string } };
  return v.entries?.map((e) => e.id) ?? (v.entry ? [v.entry.id] : v.row ? [v.row.id] : []);
}

/** Every Fuel write in the cache, in the order they started, and where this one (by what it was called with) is. */
function writesAround(client: QueryClient, vars: unknown): { writes: RowWrite[]; self: number } {
  const all = client.getMutationCache().findAll({ mutationKey: ["fuel"] });
  return {
    writes: all.map((m) => ({ at: m.state.submittedAt, rowIds: rowIdsOf(m.state.variables), status: m.state.status })),
    self: all.findIndex((m) => m.state.variables === vars),
  };
}

/** At the start: the earlier writes on the same rows that are still saving. */
function overlapAtStart(client: QueryClient, vars: unknown): number[] {
  const { writes, self } = writesAround(client, vars);
  return self < 0 ? [] : savingBefore(writes.slice(0, self), rowIdsOf(vars));
}

/** On failure: the rows an earlier failed write has already taken back. */
function leaveAlone(client: QueryClient, vars: unknown, ctx?: TakeBackContext): Set<string> {
  return alreadyTakenBack(writesAround(client, vars).writes, ctx?.overlap ?? [], rowIdsOf(vars));
}

/** onMutate and onError for each Fuel log write that changes a list on screen. */
export function fuelTakeBacks(client: QueryClient) {
  return {
    addFood: {
      onMutate: async (vars: AddFoodVars): Promise<TakeBackContext> => {
        const overlap = overlapAtStart(client, vars);
        await client.cancelQueries({ queryKey: fuelKeys.food(vars.uid) });
        client.setQueryData<LogEntry[]>(fuelKeys.food(vars.uid), (old) => upsertById(old, vars.entries));
        return { overlap };
      },
      // A failed save takes back what it showed: the refetch after it can fail too, and would leave the entries up.
      onError: (_e: unknown, vars: AddFoodVars, ctx?: TakeBackContext) =>
        void client.setQueryData<LogEntry[]>(fuelKeys.food(vars.uid), (old) => takeBack(old, { added: vars.entries }, leaveAlone(client, vars, ctx))),
    },
    updateFood: {
      onMutate: async (vars: EntryVars): Promise<TakeBackContext> => {
        const overlap = overlapAtStart(client, vars);
        await client.cancelQueries({ queryKey: fuelKeys.food(vars.uid) });
        const before = client.getQueryData<LogEntry[]>(fuelKeys.food(vars.uid))?.find((x) => x.id === vars.entry.id);
        client.setQueryData<LogEntry[]>(fuelKeys.food(vars.uid), (old) => upsertById(old, [vars.entry]));
        return { before, overlap };
      },
      onError: (_e: unknown, vars: EntryVars, ctx?: TakeBackContext) => {
        const before = ctx?.before;
        if (before) client.setQueryData<LogEntry[]>(fuelKeys.food(vars.uid), (old) => takeBack(old, { replaced: [before] }, leaveAlone(client, vars, ctx)));
      },
    },
    deleteFood: {
      onMutate: async (vars: EntryVars): Promise<TakeBackContext> => {
        const overlap = overlapAtStart(client, vars);
        await client.cancelQueries({ queryKey: fuelKeys.food(vars.uid) });
        client.setQueryData<LogEntry[]>(fuelKeys.food(vars.uid), (old) => withoutId(old, vars.entry.id));
        return { overlap };
      },
      onError: (_e: unknown, vars: EntryVars, ctx?: TakeBackContext) =>
        void client.setQueryData<LogEntry[]>(fuelKeys.food(vars.uid), (old) => takeBack(old, { removed: [vars.entry] }, leaveAlone(client, vars, ctx))),
    },
    addWater: {
      onMutate: async (vars: WaterVars): Promise<TakeBackContext> => {
        const overlap = overlapAtStart(client, vars);
        await client.cancelQueries({ queryKey: fuelKeys.water(vars.uid, vars.row.logged_on) });
        client.setQueryData<WaterRow[]>(fuelKeys.water(vars.uid, vars.row.logged_on), (old) => upsertById(old, [vars.row]));
        return { overlap };
      },
      // A failed save takes the glass back at once, on the sheet, Today, Fuel and Getting started (all read this list).
      onError: (_e: unknown, vars: WaterVars, ctx?: TakeBackContext) =>
        void client.setQueryData<WaterRow[]>(fuelKeys.water(vars.uid, vars.row.logged_on), (old) => takeBack(old, { added: [vars.row] }, leaveAlone(client, vars, ctx))),
    },
    deleteWater: {
      onMutate: async (vars: WaterVars): Promise<TakeBackContext> => {
        const overlap = overlapAtStart(client, vars);
        await client.cancelQueries({ queryKey: fuelKeys.water(vars.uid, vars.row.logged_on) });
        client.setQueryData<WaterRow[]>(fuelKeys.water(vars.uid, vars.row.logged_on), (old) => withoutId(old, vars.row.id));
        return { overlap };
      },
      onError: (_e: unknown, vars: WaterVars, ctx?: TakeBackContext) =>
        void client.setQueryData<WaterRow[]>(fuelKeys.water(vars.uid, vars.row.logged_on), (old) => takeBack(old, { removed: [vars.row] }, leaveAlone(client, vars, ctx))),
    },
  };
}
