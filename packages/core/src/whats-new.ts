// What's new, newest first: shown in Settings > About. Short lines in plain words. Add an entry with each release.
export type Release = { version: string; date: string; lines: string[] };

export const WHATS_NEW: readonly Release[] = [
  {
    version: "1.0.0",
    date: "2026-12-13",
    lines: [
      "A new Settings, in clear sections.",
      "Light, dark or match your phone, and Reduce animations.",
      "Units: kg or lb, km or miles, ml or fl oz, kcal or kJ.",
      "Profile photo, bio, and changing your email or password.",
      "Rest, warm-up sets and barbell weight for your workouts.",
      "Hide numbers in Fuel.",
      "Report a bug or send an idea, or shake your phone to report.",
      "Plans tell you when a muscle gets less than it needs, with a one-tap fix.",
      "Strava, Google Health and Health Connect.",
    ],
  },
];

/** "27 December 2026". */
export const releaseDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
