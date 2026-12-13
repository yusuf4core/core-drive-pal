// Shake the phone to report a bug (Settings > Help, on by default). Two strong jolts within a second open the report
// sheet with this screen attached. Needs expo-sensors in the build; without it, shaking does nothing.
import { router, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { noteScreen } from "./support";
import { haptic } from "./haptics";
import { usePrefs } from "./prefs";
import { isHelpScreen } from "./support";

type Sub = { remove(): void };
type Accel = { setUpdateInterval(ms: number): void; addListener(cb: (m: { x: number; y: number; z: number }) => void): Sub };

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
          router.push({ pathname: "/settings/report", params: { kind: "bug" } });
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
