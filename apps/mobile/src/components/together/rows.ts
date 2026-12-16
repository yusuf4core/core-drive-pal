// Members of a session as the summary's rows: the linked workout's own time and distance once finished, else what the
// live strip last had.
import type { TogetherMember } from "@4core/api";
import type { SummaryRow } from "@4core/core/together";

export const summaryRows = (members: TogetherMember[]): SummaryRow[] =>
  members.map((m) => ({
    firstName: m.firstName,
    me: m.me,
    activity: m.activity,
    sec: m.workoutSec ?? m.elapsedSec ?? 0,
    distanceM: m.workoutM ?? m.distanceM ?? 0,
    source: m.source,
    finished: m.workoutId !== null && m.finished,
  }));
