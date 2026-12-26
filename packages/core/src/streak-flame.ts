// The streak flame: one drawing for the app, the home-screen widgets and the share cards. The app draws lucide's Flame
// (StreakBadge, the streak screen, Squad), the share cards draw this path (components/share/scene.ts), and the widgets,
// which cannot draw a path, show it as a PNG the app saves where they can read it (lib/widget-flame.ts). With a streak
// the flame is filled in the Energy colour; with none it is a muted outline, as in the app.
//
// The PNGs are drawn by streak-flame-draw.ts, only in a script and in tests, never on the phone: their bytes are in
// streak-flame-png.generated.ts. This file is what the app may import.
import { STREAK_FLAME_PNG } from "./streak-flame-png.generated.ts";

/** lucide's flame as lucide-react-native ships it (24 x 24, drawn with a 2-wide round stroke). A test keeps them equal. */
export const STREAK_FLAME_PATH = "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4";
export const STREAK_FLAME_VIEWBOX = 24;
export const STREAK_FLAME_STROKE = 2;
/** Pixels a side of the widget's picture: enough for 16 points at 3x and 16 dp at 4x. */
export const STREAK_FLAME_PX = 72;

export type StreakFlameLook = "filled" | "outline";
export const STREAK_FLAME_LOOKS: readonly StreakFlameLook[] = ["filled", "outline"];

/** Filled with a streak, an outline with none, as the app's streak badge. */
export function streakFlameLook(streakDays: number): StreakFlameLook {
  return Number.isFinite(streakDays) && streakDays > 0 ? "filled" : "outline";
}

/** A flame PNG to save for the widgets: its file name (from a hash of its bytes), its bytes as base64 and its size. */
export type StreakFlameFile = { name: string; base64: string; size: number };

export function streakFlameFile(look: StreakFlameLook): StreakFlameFile {
  return STREAK_FLAME_PNG[look];
}

/** FNV-1a of some bytes, as 8 hex digits. */
export function fnv1a(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let k = 0; k < bytes.length; k++) {
    h ^= bytes[k]!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** The file name for a flame PNG: a new drawing gives new bytes, so a new name, and a phone never keeps an old picture. */
export function streakFlameFileName(look: StreakFlameLook, bytes: Uint8Array): string {
  return `streak-flame-${look}-${fnv1a(bytes)}.png`;
}

// Names this code gives, now and in earlier drawings (which also had the size: streak-flame-filled-72-<hash>.png).
const OURS = /^streak-flame-(filled|outline)-(\d+-)?[0-9a-f]{8}\.png(\.tmp)?$/;

/**
 * Which files in the widgets' folder to delete: flame files this code named, other than the ones in use now, and any
 * half-written temporary file. Anything else in the folder is never touched.
 */
export function staleStreakFlameFiles(names: readonly string[], keep: readonly string[]): string[] {
  return names.filter((n) => OURS.test(n) && !keep.includes(n));
}

/** A saved flame is used only if it has exactly the right number of bytes: a cut-short file counts as missing. */
export function streakFlameFileOk(file: StreakFlameFile, savedSize: number | null | undefined): boolean {
  return savedSize === file.size;
}

/** The widgets' folder, as the app reaches it (expo-file-system there, a stand-in in tests). Names, not paths. */
export type FlameFolder = {
  /** The file's size in bytes, or null if there is none. */
  size(name: string): number | null;
  /** Writes base64 as bytes, making the folder if need be. */
  writeBase64(name: string, base64: string): void;
  move(from: string, to: string): void;
  remove(name: string): void;
  list(): string[];
  uri(name: string): string;
};

/**
 * Saves a flame where the widgets read it and gives its address, or null for no flame (the widget then shows the
 * streak's words alone). Never leaves a half-written file under the real name: it writes a temporary file, checks
 * its size and moves it into place. A file already there counts only at the right size. It deletes nothing else:
 * old drawings go only after the widgets have their new props (afterWidgetUpdate).
 */
export function saveStreakFlame(look: StreakFlameLook, folder: FlameFolder): string | null {
  const want = streakFlameFile(look);
  const tmp = `${want.name}.tmp`;
  try {
    if (streakFlameFileOk(want, folder.size(want.name))) return folder.uri(want.name);
    if (folder.size(want.name) !== null) folder.remove(want.name);
    if (folder.size(tmp) !== null) folder.remove(tmp);
    folder.writeBase64(tmp, want.base64);
    if (!streakFlameFileOk(want, folder.size(tmp))) {
      folder.remove(tmp);
      return null;
    }
    folder.move(tmp, want.name);
    if (!streakFlameFileOk(want, folder.size(want.name))) {
      if (folder.size(want.name) !== null) folder.remove(want.name);
      return null;
    }
  } catch {
    try {
      if (folder.size(tmp) !== null) folder.remove(tmp);
    } catch {
      // Nothing more to do: no flame this time.
    }
    return null;
  }
  return folder.uri(want.name);
}

/** The file name in a flame's address (file:///…/streak-flame-filled-1a2b3c4d.png). */
const nameOf = (uri: string) => decodeURIComponent(uri.slice(uri.lastIndexOf("/") + 1));

/**
 * Updates the widgets, then clears flame files from earlier drawings (and half-written ones), only once the update
 * has gone through: until then a widget may still be showing an old file. Never deletes the files in use now nor any
 * file the widgets were just given. If the update throws, nothing is deleted and the error goes to the caller.
 */
export function afterWidgetUpdate(folder: FlameFolder | null, given: readonly (string | null | undefined)[], update: () => void): void {
  update();
  if (!folder) return;
  try {
    const keep = [...STREAK_FLAME_LOOKS.map((l) => streakFlameFile(l).name), ...given.filter((u): u is string => !!u).map(nameOf)];
    for (const old of staleStreakFlameFiles(folder.list(), keep)) folder.remove(old);
  } catch {
    // Old files only take a little room: the widgets are updated all the same.
  }
}
