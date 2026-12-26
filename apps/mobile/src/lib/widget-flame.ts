// The streak flame for the home-screen widgets: the app's own lucide flame (STREAK_FLAME_PATH in core), saved as a PNG
// in the folder the widgets can read (expo-widgets' widgetsDirectory: the App Group on iPhone, the app's files on
// Android). A widget cannot draw a path, and runs on its own, so it gets the file's address through its props.
// Saved once per drawing: a new path in core gives a new file name.
import { STREAK_FLAME_PX, streakFlameFileName, streakFlameLook, streakFlamePng, type StreakFlameLook } from "@4core/core/streak-flame";
import { File } from "expo-file-system";

export type WidgetFlame = { uri: string; filled: boolean };

const saved = new Map<StreakFlameLook, string>();

function fileFor(look: StreakFlameLook): string | null {
  const known = saved.get(look);
  if (known) return known;
  try {
    // Builds from before expo-widgets have no widgets, and no folder for them.
    const dir: string | undefined = require("expo-widgets").widgetsDirectory;
    if (!dir) return null;
    const file = new File(dir, streakFlameFileName(look, STREAK_FLAME_PX));
    if (!file.exists) {
      file.create({ intermediates: true });
      file.writeSync(streakFlamePng(look, STREAK_FLAME_PX));
    }
    saved.set(look, file.uri);
    return file.uri;
  } catch (e) {
    // The widget then shows the streak's words with no flame.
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
