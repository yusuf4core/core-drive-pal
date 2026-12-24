// What a Fuel log write shows before the server answers, and how a failed one takes it back. registerFuelMutations
// (fuel.ts) adds the save itself and the refresh after it. Kept apart from fuel.ts, which needs the phone, so the tests
// run these on a real query client. The rule for writes on one row failing is rowAfterFailure in core.
import type { Tables } from "@4core/api";
import type { LogEntry } from "@4core/core/log";
import { alreadyTakenBack, nextStamp, putRow, rowAfterFailure, savingBefore, takeBack, type OptimisticChange, type RowStep, type RowWrite } from "@4core/core/optimistic";
import type { Mutation, QueryClient } from "@tanstack/react-query";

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

/** A row as a write found it and as it left it (null: not on show). */
type RowChange = { before: unknown; after: unknown };

/**
 * What a write keeps from its start: the earlier writes on its rows still saving then, and each of its rows before and
 * after it. `before` (an edited row as it was) is from older builds, read only by a write they queued.
 */
export type TakeBackContext = { overlap?: number[]; rows?: Record<string, RowChange>; before?: LogEntry; stamp?: number };

/**
 * Each write's stamp (nextStamp in core), given as its onMutate starts, so a write that starts while another's onMutate
 * still runs can name it. Kept in the write's context too, which is saved with it, for after a restart.
 */
const stamps = new WeakMap<object, number>();
// The last stamp given, per query client: the app has one a run, so a new one is a restart.
const lastStamps = new WeakMap<QueryClient, number>();
function stampFor(client: QueryClient, vars: unknown): number {
  const key = vars as object;
  const had = stamps.get(key);
  if (had !== undefined) return had;
  // Later than every write still held, restored ones included, even if the clock went back across a restart.
  const seen = client.getMutationCache().findAll({ mutationKey: ["fuel"] }).filter((m) => m.state.variables !== vars).map(stampOf);
  const stamp = nextStamp(lastStamps.get(client) ?? 0, Date.now(), seen);
  lastStamps.set(client, stamp);
  stamps.set(key, stamp);
  return stamp;
}

/** A write's stamp: given this run, kept in its context, or (queued by an older build) its start time. */
function stampOf(m: Pick<Mutation<unknown, Error, unknown, unknown>, "state">): number {
  const vars = m.state.variables;
  const given = vars !== null && typeof vars === "object" ? stamps.get(vars) : undefined;
  return given ?? (m.state.context as TakeBackContext | undefined)?.stamp ?? m.state.submittedAt;
}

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
    writes: all.map((m) => ({ at: stampOf(m), rowIds: rowIdsOf(m.state.variables), status: m.state.status })),
    self: all.findIndex((m) => m.state.variables === vars),
  };
}

/** At the start: the earlier writes on the same rows that are still saving. */
function overlapAtStart(client: QueryClient, vars: unknown): number[] {
  const { writes, self } = writesAround(client, vars);
  return self < 0 ? [] : savingBefore(writes.slice(0, self), rowIdsOf(vars));
}

/** Each of the write's rows as the list shows it now, and as the write leaves it. */
function rowsAround<T extends { id: string }>(list: T[] | undefined, after: Record<string, T | null>): Record<string, RowChange> {
  return Object.fromEntries(Object.entries(after).map(([id, row]) => [id, { before: list?.find((x) => x.id === id) ?? null, after: row }]));
}

/**
 * On failure: the list with each of this write's rows as the run of writes on it leaves it (rowAfterFailure in core).
 * A write queued by an older build and replayed on this one kept no rows, so it is taken back by the rule that build
 * had: with `overlap` (PR 168), leaving the rows an earlier overlapping write failed on (alreadyTakenBack in core); with
 * neither, its own change only.
 */
function afterFailure<T extends { id: string }>(client: QueryClient, list: T[] | undefined, vars: unknown, ctx: TakeBackContext | undefined, own: OptimisticChange<T>): T[] {
  const all = client.getMutationCache().findAll({ mutationKey: ["fuel"] });
  const self = all.find((m) => m.state.variables === vars);
  if (!ctx?.rows || !self) {
    const leave = ctx?.overlap ? alreadyTakenBack(writesAround(client, vars).writes, ctx.overlap, rowIdsOf(vars)) : undefined;
    return takeBack(list, own, leave);
  }
  let out = list ?? [];
  for (const id of rowIdsOf(vars)) {
    const steps: RowStep<T>[] = [];
    for (const m of all) {
      const kept = m === self ? ctx : (m.state.context as TakeBackContext | undefined);
      const row = kept?.rows?.[id];
      if (row) steps.push({ at: stampOf(m), status: m.state.status, before: row.before as T | null, after: row.after as T | null, overlap: kept.overlap ?? [] });
    }
    out = putRow(out, id, rowAfterFailure(steps, stampOf(self)));
  }
  return out;
}

/** onMutate and onError for each Fuel log write that changes a list on screen. */
export function fuelTakeBacks(client: QueryClient) {
  /** Moves the list at once, and keeps what the take-back needs: the overlap, and each row before and after. */
  async function show<T extends { id: string }>(key: readonly unknown[], vars: unknown, after: Record<string, T | null>): Promise<TakeBackContext> {
    const stamp = stampFor(client, vars);
    const overlap = overlapAtStart(client, vars);
    await client.cancelQueries({ queryKey: key });
    const rows = rowsAround(client.getQueryData<T[]>(key), after);
    // Added and edited rows go last, as they always have (Fuel sorts by time); removed ones come out.
    client.setQueryData<T[]>(key, (old) => Object.entries(after).reduce((list, [id, row]) => (row ? upsertById(list, [row]) : withoutId(list, id)), old ?? []));
    return { overlap, rows, stamp };
  }
  const only = <T extends { id: string }>(rows: T[], gone = false) => Object.fromEntries(rows.map((r) => [r.id, gone ? null : r]));
  const food = (uid: string) => fuelKeys.food(uid);
  const water = (vars: WaterVars) => fuelKeys.water(vars.uid, vars.row.logged_on);

  return {
    addFood: {
      onMutate: (vars: AddFoodVars) => show<LogEntry>(food(vars.uid), vars, only(vars.entries)),
      // A failed save takes back what it showed: the refetch after it can fail too, and would leave the entries up.
      onError: (_e: unknown, vars: AddFoodVars, ctx?: TakeBackContext) =>
        void client.setQueryData<LogEntry[]>(food(vars.uid), (old) => afterFailure(client, old, vars, ctx, { added: vars.entries })),
    },
    updateFood: {
      onMutate: (vars: EntryVars) => show<LogEntry>(food(vars.uid), vars, only([vars.entry])),
      onError: (_e: unknown, vars: EntryVars, ctx?: TakeBackContext) =>
        void client.setQueryData<LogEntry[]>(food(vars.uid), (old) => afterFailure(client, old, vars, ctx, { replaced: ctx?.before ? [ctx.before] : [] })),
    },
    deleteFood: {
      onMutate: (vars: EntryVars) => show<LogEntry>(food(vars.uid), vars, only([vars.entry], true)),
      onError: (_e: unknown, vars: EntryVars, ctx?: TakeBackContext) =>
        void client.setQueryData<LogEntry[]>(food(vars.uid), (old) => afterFailure(client, old, vars, ctx, { removed: [vars.entry] })),
    },
    addWater: {
      onMutate: (vars: WaterVars) => show<WaterRow>(water(vars), vars, only([vars.row])),
      // A failed save takes the glass back at once, on the sheet, Today, Fuel and Getting started (all read this list).
      onError: (_e: unknown, vars: WaterVars, ctx?: TakeBackContext) =>
        void client.setQueryData<WaterRow[]>(water(vars), (old) => afterFailure(client, old, vars, ctx, { added: [vars.row] })),
    },
    deleteWater: {
      onMutate: (vars: WaterVars) => show<WaterRow>(water(vars), vars, only([vars.row], true)),
      onError: (_e: unknown, vars: WaterVars, ctx?: TakeBackContext) =>
        void client.setQueryData<WaterRow[]>(water(vars), (old) => afterFailure(client, old, vars, ctx, { removed: [vars.row] })),
    },
  };
}
