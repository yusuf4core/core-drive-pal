// Shake the phone to report a bug (Settings > Help, on by default). Two strong jolts within a second capture this
// screen (the app's own view, nothing from Photos) and open the report sheet with it attached, to keep or remove.
// Needs expo-sensors and react-native-view-shot in the build; without them, shaking does nothing or attaches nothing.
import { router, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { noteScreen } from "./support";
import { haptic } from "./haptics";
import { usePrefs } from "./prefs";
import { isHelpScreen } from "./support";

type Sub = { remove(): void };
type Accel = { setUpdateInterval(ms: number): void; addListener(cb: (m: { x: number; y: number; z: number }) => void): Sub };

/** A JPEG of what the app is showing now, in the app's cache. Null where the build has no view capture. */
async function captureAppScreen(): Promise<string | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const shot = require("react-native-view-shot") as { captureScreen(o: { format: "jpg"; quality: number; result: "tmpfile" }): Promise<string> };
    return await shot.captureScreen({ format: "jpg", quality: 0.8, result: "tmpfile" });
  } catch {
    return null;
  }
}

function accelerometer(): Accel | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require("expo-sensors") as { Accelerometer: Accel }).Accelerometer;
  } catch {
    return null;
  }
}

const JOLT_G = 2.3;
// A run, ride or live workout shakes the phone by itself: never there.
const MOVING = /^\/(run|logger)\b/;

export function ShakeToReport({ enabled }: { enabled: boolean }) {
  const on = usePrefs().shakeToReport && enabled;
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  useEffect(() => {
    const a = on ? accelerometer() : null;
    if (!a) return;
    let last = 0;
    let opened = 0;
    let sub: Sub | null = null;
    try {
      a.setUpdateInterval(100);
      sub = a.addListener(({ x, y, z }) => {
        if (Math.sqrt(x * x + y * y + z * z) < JOLT_G) return;
        const now = Date.now();
        if (now - last < 1000 && now - opened > 4000 && !isHelpScreen(pathRef.current) && !MOVING.test(pathRef.current)) {
          opened = now;
          haptic.warning();
          void captureAppScreen().then((shot) =>
            router.push({ pathname: "/settings/report", params: shot ? { kind: "bug", shot } : { kind: "bug" } }),
          );
        }
        last = now;
      });
    } catch {
      sub = null;
    }
    return () => sub?.remove();
  }, [on]);
  return null;
}

/** Keeps the screen the member is on, for reports. */
export function ScreenTracker() {
  const path = usePathname();
  useEffect(() => noteScreen(path), [path]);
  return null;
}
