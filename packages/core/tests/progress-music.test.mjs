import { describe, expect, it } from "bun:test";
import { isPlaceholderLink, OTHER_APPS, PLAYLISTS, playlistLink, SESSION_TYPES, sessionTypeFor, suggestPlaylists } from "../src/music.ts";
import {
  addMonth, compareRows, defaultComparison, nextReminderDate, photoDays, photoPath, photoStreakText, POSE_HINTS, REMINDER_BODY, sharedPose,
} from "../src/progress-photos.ts";

const ex = (name, isLower) => ({ id: name.toLowerCase().replace(/ /g, "-"), name, sets: 3, reps: "8", targetRpe: 8, restSec: 90, isLower, alternatives: [] });

describe("music", () => {
  it("picks a session type from the planned day", () => {
    expect(sessionTypeFor({ title: "Lower A", exercises: [ex("Back Squat", true), ex("Leg Press", true), ex("Calf Raise", true)] })).toBe("leg-day");
    expect(sessionTypeFor({ title: "Upper A", exercises: [ex("Bench Press", false), ex("Barbell Row", false)] })).toBe("upper");
    expect(sessionTypeFor({ title: "Long Zone 2 Run · 12 km", exercises: [] })).toBe("long-run");
    expect(sessionTypeFor({ title: "Threshold Intervals", exercises: [] })).toBe("intervals");
    expect(sessionTypeFor({ title: "Zone 2 easy", exercises: [] })).toBe("zone-2");
    expect(sessionTypeFor({ title: "Recovery and mobility", exercises: [] })).toBe("recovery");
    expect(sessionTypeFor({ title: "Fight camp: bag rounds", exercises: [] })).toBe("fight-camp");
  });

  it("has a 4Core playlist for every session type", () => {
    for (const t of SESSION_TYPES) expect(PLAYLISTS.some((p) => p.sessionTypes.includes(t))).toBe(true);
    expect(new Set(PLAYLISTS.map((p) => p.id)).size).toBe(PLAYLISTS.length);
  });

  it("suggests 4Core's playlist first, then the one picked last time for that type", () => {
    expect(suggestPlaylists("leg-day", []).suggested.id).toBe("leg-day");
    const again = suggestPlaylists("leg-day", [{ sessionType: "leg-day", provider: "apple-music", playlistId: "heavy" }]);
    expect(again).toMatchObject({ remembered: true, provider: "apple-music" });
    expect(again.suggested.id).toBe("heavy");
    expect(again.others.map((p) => p.id)).toEqual(["leg-day"]);
    // A pick for another type, or a playlist that no longer exists, is ignored.
    expect(suggestPlaylists("upper", [{ sessionType: "leg-day", provider: "spotify", playlistId: "heavy" }]).suggested.id).toBe("upper");
    expect(suggestPlaylists("upper", [{ sessionType: "upper", provider: "spotify", playlistId: "gone" }]).remembered).toBe(false);
  });

  it("opens a search while a link is still a placeholder, and the real link once it is set", () => {
    const leg = PLAYLISTS[0];
    expect(isPlaceholderLink(leg.spotify)).toBe(true);
    expect(playlistLink(leg, "spotify")).toBe("https://open.spotify.com/search/4Core%20Leg%20Day");
    expect(playlistLink(leg, "apple-music")).toBe("https://music.apple.com/search?term=4Core%20Leg%20Day");
    expect(playlistLink({ ...leg, spotify: "https://open.spotify.com/playlist/abc" }, "spotify")).toBe("https://open.spotify.com/playlist/abc");
  });

  it("offers Open only for Audible, Amazon Music and YouTube Music", () => {
    expect(OTHER_APPS.map((a) => a.label)).toEqual(["Audible", "Amazon Music", "YouTube Music"]);
  });
});

describe("progress photos", () => {
  const photo = (id, takenOn, pose, bodyweightKg = null) => ({ id, takenOn, pose, storagePath: `u/${id}.jpg`, localOnly: false, bodyweightKg });
  const photos = [
    photo("a", "2026-09-01", "front", 84), photo("b", "2026-09-01", "side", 84), photo("c", "2026-09-01", "back", 84),
    photo("d", "2026-12-01", "front", 81.5), photo("e", "2026-12-01", "back", 81.5),
  ];

  it("groups photos by day, newest first, and compares the oldest with the newest", () => {
    const days = photoDays(photos);
    expect(days.map((d) => d.date)).toEqual(["2026-12-01", "2026-09-01"]);
    expect(Object.keys(days[0].poses)).toEqual(["front", "back"]);
    expect(defaultComparison(days)).toEqual({ before: "2026-09-01", after: "2026-12-01" });
    expect(defaultComparison(days.slice(0, 1))).toBeNull();
    expect(sharedPose(days[0], days[1], "side")).toBe("front");
  });

  it("shows bodyweight and key lifts as of each date underneath", () => {
    const [after, before] = photoDays(photos);
    const sets = [
      { date: "2026-08-20", exerciseId: "back-squat", weightKg: 100, reps: 5, done: true, setType: "working" },
      { date: "2026-11-28", exerciseId: "back-squat", weightKg: 110, reps: 5, done: true, setType: "working" },
    ];
    const rows = compareRows(before, after, sets, { sex: "male", age: 30, bodyweightKg: 82 });
    expect(rows[0]).toEqual({ label: "Bodyweight", before: "84 kg", after: "81.5 kg", change: "−2.5 kg", line: "84 kg to 81.5 kg" });
    expect(rows[1]).toEqual({ label: "Squat, est. 1RM", before: "117 kg", after: "128 kg", change: "+11 kg", line: "117 kg to 128 kg" });
    expect(rows).toHaveLength(2);
  });

  it("says when a lift was first logged after the earlier date", () => {
    const [after, before] = photoDays(photos);
    const sets = [{ date: "2026-11-28", exerciseId: "back-squat", weightKg: 110, reps: 5, done: true, setType: "working" }];
    const squat = compareRows(before, after, sets, { sex: "male", age: 30, bodyweightKg: 82 })[1];
    expect(squat).toMatchObject({ before: "Not logged", change: "", line: "128 kg, first logged since" });
  });

  it("reminds a month after the last photos, never in the past", () => {
    expect(addMonth("2026-01-31")).toBe("2026-02-28");
    expect(addMonth("2026-12-15")).toBe("2027-01-15");
    expect(nextReminderDate("2026-12-01", "2026-12-16")).toBe("2027-01-01");
    expect(nextReminderDate("2026-09-01", "2026-12-16")).toBe("2027-01-01");
    expect(nextReminderDate(null, "2026-12-16")).toBe("2027-01-16");
  });

  it("keeps each photo in the member's own folder", () => {
    expect(photoPath("user-1", "p-1")).toBe("user-1/p-1.jpg");
  });

  it("talks about consistency and position, never appearance", () => {
    const copy = [REMINDER_BODY, ...Object.values(POSE_HINTS), photoStreakText([]), photoStreakText(photoDays(photos))].join(" ").toLowerCase();
    for (const word of ["look", "lean", "fat", "slim", "toned", "body goals", "transform", "weak", "ripped", "shred"]) expect(copy.includes(word) && !copy.includes("look straight")).toBe(false);
    expect(photoStreakText(photoDays(photos))).toBe("2 sets over 3 months.");
  });
});

import { sessionTypeForWorkout } from "../src/music.ts";
describe("music in the logger", () => {
  it("picks the session type from a live workout", () => {
    expect(sessionTypeForWorkout({ title: "Lower A", exercises: [{ exerciseId: "back-squat", name: "Back Squat", isLower: true }, { exerciseId: "rdl", name: "Romanian Deadlift", isLower: true }] })).toBe("leg-day");
    expect(sessionTypeForWorkout({ title: "Empty workout", exercises: [{ exerciseId: "bench-press", name: "Bench Press", isLower: false }] })).toBe("upper");
  });
});
