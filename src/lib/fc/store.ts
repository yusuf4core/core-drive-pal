import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ageOf, parseDob, skuById, thresholds, todayKey, nowTime, type Dob } from "./data";

export type LogEntry = { id: string; date: string; time: string; sku: string; portion: number; source: "scan" | "scan · no pts" | "manual" | "queued"; pts: number };

type Data = {
  onboarded: boolean;
  onboardStep: number;
  name: string;
  email: string;
  dob: Dob | null;
  points: number;
  foundersClaimed: number;
  claimed: number[];
  apps: { apple: boolean; strava: boolean };
  log: LogEntry[];
  scans: number;
  consents: { terms: boolean; health: boolean; location: boolean; marketing: boolean };
  notif: { streak: boolean; milestones: boolean; drops: boolean; checkin: boolean };
  offline: boolean;
};

export const initialData = (): Data => ({
  onboarded: false,
  onboardStep: 0,
  name: "Jake Morgan",
  email: "jake.morgan@icloud.com",
  dob: null,
  points: 260,
  foundersClaimed: 212,
  claimed: [],
  apps: { apple: true, strava: false },
  log: [{ id: "seed", date: todayKey(), time: "07:10", sku: "citrus-high", portion: 1, source: "scan", pts: 10 }],
  scans: 1,
  consents: { terms: true, health: true, location: false, marketing: false },
  notif: { streak: true, milestones: true, drops: true, checkin: false },
  offline: false,
});

export type ScanResult = { pts: number; msg: string; queued?: boolean; unlocked?: number };

type Actions = {
  set: (p: Partial<Data>) => void;
  reset: () => void;
  skipToDemo: () => void;
  scan: (skuId: string, rescan?: boolean) => ScanResult;
  logManual: (skuId: string, portion: number) => void;
  claim: (at: number, founders: boolean) => void;
};

export const useDemo = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...initialData(),
      set: (p) => set(p),
      reset: () => set({ ...initialData(), points: 0, scans: 0, log: [], claimed: [] }),
      skipToDemo: () => set({ onboarded: true, onboardStep: 0, dob: { d: "14", m: "03", y: "1994" } }),
      scan: (skuId, rescan) => {
        const s = get();
        const sku = skuById(skuId);
        const today = s.log.filter((l) => l.date === todayKey());
        const scanPtsToday = today.filter((l) => l.source === "scan").reduce((a, l) => a + l.pts, 0);
        let r: ScanResult;
        if (s.offline) r = { pts: 0, msg: "No signal. We'll check this code when you're back online.", queued: true };
        else if (rescan) r = { pts: 0, msg: "Already redeemed. Each code earns points once." };
        else if (isUnder16(s.dob) && sku.stim !== "non") r = { pts: 0, msg: "This can is 16+." };
        else if (scanPtsToday + 10 > 50) r = { pts: 0, msg: "Daily limit reached. 50 points a day, max." };
        else r = { pts: 10, msg: "Code checked. Points banked." };
        const before = s.points;
        const after = before + r.pts;
        const entry: LogEntry = {
          id: Math.random().toString(36).slice(2),
          date: todayKey(),
          time: nowTime(),
          sku: skuId,
          portion: 1,
          source: r.queued ? "queued" : r.pts ? "scan" : "scan · no pts",
          pts: r.pts,
        };
        const crossed = thresholds(after).filter((t) => t > before && t <= after && !s.claimed.includes(t)).pop();
        if (crossed) r.unlocked = crossed;
        set({ points: after, log: [...s.log, entry], scans: s.scans + 1 });
        return r;
      },
      logManual: (skuId, portion) =>
        set((s) => ({
          log: [...s.log, { id: Math.random().toString(36).slice(2), date: todayKey(), time: nowTime(), sku: skuId, portion, source: "manual", pts: 0 }],
        })),
      claim: (at, founders) =>
        set((s) => ({ claimed: [...s.claimed, at], foundersClaimed: founders ? s.foundersClaimed + 1 : s.foundersClaimed })),
    }),
    { name: "4core-demo", skipHydration: true, partialize: ({ set: _a, reset: _b, skipToDemo: _c, scan: _d, logManual: _e, claim: _f, ...d }) => d },
  ),
);

export function isUnder16(dob: Dob | null) {
  const dt = dob && parseDob(dob);
  return dt ? ageOf(dt) < 16 : false;
}

export function useTodayLog() {
  const log = useDemo((s) => s.log);
  const k = todayKey();
  return log.filter((l) => l.date === k);
}
export function useCaffeine() {
  return useTodayLog().reduce((a, l) => a + skuById(l.sku).caffeine * l.portion, 0);
}

let hydrated = false;
export function useHydrated() {
  const [ok, setOk] = useState(hydrated);
  useEffect(() => {
    if (hydrated) return;
    Promise.resolve(useDemo.persist.rehydrate()).then(() => {
      hydrated = true;
      setOk(true);
    });
  }, []);
  return ok;
}
