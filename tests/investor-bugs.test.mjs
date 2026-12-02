import { expect, it } from "bun:test";
import { validBodyMeasurements } from "../src/lib/fc/goals.ts";
import { getWeekSchedule, programmeById } from "../src/lib/fc/programmes.ts";
it("Wednesday is rest and Thursday has the Back and arms session", () => {
 const p = programmeById("build-upper-lower");
 const rest = getWeekSchedule(p, [], 3, new Date(2026,11,2,10));
 expect(rest.todaySession).toBeNull(); expect(rest.nextSession.id).toBe("bul-upper-b");
 expect(getWeekSchedule(p,[],3,new Date(2026,11,3,10)).todaySession?.id).toBe("bul-upper-b");
});
it("accepts sensible measurements including decimal kg and rejects empty and out of range", () => {
 expect(validBodyMeasurements(178,72.5)).toBe(true);
 for (const [h,w] of [[0,0],[119,72],[241,72],[178,34],[178,251],[NaN,72]]) expect(validBodyMeasurements(h,w)).toBe(false);
});
