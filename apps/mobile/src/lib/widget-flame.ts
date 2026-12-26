// The streak flame for the home-screen widgets: the app's own lucide flame (STREAK_FLAME_PATH in core), saved as a PNG
// in the folder the widgets can read (expo-widgets' widgetsDirectory: the App Group on iPhone, the app's files on
// Android). A widget cannot draw a path, and runs on its own, so it gets the file's address through its props.
// The PNG's bytes come ready-made from core (drawn by a script, never on the phone): this only writes them, once per
// drawing, safely (saveStreakFlame), and the file's name is a hash of its bytes. Files from earlier drawings are
// deleted only after the widgets have their new props (afterWidgetUpdate, in lib/home-widget.ts).
import { saveStreakFlame, streakFlameLook, type FlameFolder, type StreakFlameLook } from "@4core/core/streak-flame";
import { Directory, File } from "expo-file-system";

export type WidgetFlame = { uri: string; filled: boolean };

const saved = new Map<StreakFlameLook, string>();

function folderAt(dir: string): FlameFolder {
  const file = (name: string) => new File(dir, name);
  return {
    size: (name) => {
      const f = file(name);
      return f.exists ? f.size : null;
    },
    writeBase64: (name, base64) => {
      const f = file(name);
      f.create({ intermediates: true, overwrite: true });
      f.writeSync(base64, { encoding: "base64" });
    },
    move: (from, to) => file(from).moveSync(file(to)),
    remove: (name) => file(name).delete(),
    list: () => new Directory(dir).list().map((e) => e.name),
    uri: (name) => file(name).uri,
  };
}

/** The widgets' folder, or null in builds from before expo-widgets (no widgets, and no folder for them). */
export function widgetFlameFolder(): FlameFolder | null {
  try {
    const dir: string | undefined = require("expo-widgets").widgetsDirectory;
    return dir ? folderAt(dir) : null;
  } catch {
    return null;
  }
}

function fileFor(look: StreakFlameLook): string | null {
  const known = saved.get(look);
  if (known) return known;
  try {
    const folder = widgetFlameFolder();
    if (!folder) return null;
    const uri = saveStreakFlame(look, folder);
    if (uri) saved.set(look, uri);
    // No flame: the widget then shows the streak's words alone, and the next update tries again.
    return uri;
  } catch (e) {
    if (__DEV__) console.warn("Widget flame not saved", e);
    return null;
  }
}

/** The flame the widgets draw beside the streak: filled with a streak, an outline with none (streakFlameLook). */
export function widgetFlame(streakDays: number): WidgetFlame | null {
  const look = streakFlameLook(streakDays);
  const uri = fileFor(look);
  return uri ? { uri, filled: look === "filled" } : null;
}
