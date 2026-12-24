// + Log holds “Adding to today” while it is open (useHoldPlusLogToday, lib/plus-log-today.ts, FEATURES.fuelPastDay). The
// intervals tile (FEATURES.cardioIntervals) must let go of it when it opens the timer, as Record a run does: both close
// + Log first (router.dismissAll), which unmounts the sheet and so releases the hold. Log a session, opened when the
// timer finishes, then never says it adds to today because of a + Log that is no longer there.
import { describe, expect, test } from "bun:test";
import { render } from "@testing-library/react-native/pure";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, Fragment } from "react";
import { Text } from "react-native";
import { FEATURES } from "../src/lib/features";
import { useHoldPlusLogToday, usePlusLogToday } from "../src/lib/plus-log-today";

const src = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");

describe("the intervals tile and + Log's “Adding to today”", () => {
  test("the tile closes + Log before it opens the timer, exactly as Record a run does", () => {
    const log = src("app/log/index.tsx");
    expect(log).toContain('onPress={() => { router.dismissAll(); router.push("/run"); }}');
    expect(log).toContain('onPress={() => { router.dismissAll(); router.push("/intervals"); }}');
    // Opened over + Log (go), the hold would stay; the timer is never opened that way.
    expect(log).not.toMatch(/go\(\s*["']\/intervals/);
    // The one hold is + Log's own, for as long as it is mounted.
    expect(log.split("useHoldPlusLogToday(").length - 1).toBe(1);
    expect(src("lib/plus-log-today.ts")).toContain("return () => setViaPlusLog(false);");
    // Nothing on the timer's side takes the hold or keeps it.
    for (const file of ["app/intervals/index.tsx", "components/intervals/IntervalsSetup.tsx", "components/intervals/IntervalsLive.tsx", "components/intervals/IntervalsFinish.tsx", "components/intervals/IntervalsCountdown.tsx"]) {
      expect(src(file)).not.toContain("plus-log-today");
    }
  });

  test("closing + Log releases the hold, so the sheet after the timer adds to today without saying so", async () => {
    const flags = FEATURES as { fuelPastDay: boolean };
    const before = flags.fuelPastDay;
    flags.fuelPastDay = true;
    try {
      const PlusLog = () => {
        useHoldPlusLogToday(true);
        return null;
      };
      const LaterSheet = () => createElement(Text, { testID: "via" }, usePlusLogToday() ? "held" : "free");
      // + Log open beside the sheet that reads the hold; then + Log closed (router.dismissAll unmounts its screen).
      const App = ({ plusLogOpen }: { plusLogOpen: boolean }) => createElement(Fragment, null, plusLogOpen ? createElement(PlusLog) : null, createElement(LaterSheet));
      const ui = await render(createElement(App, { plusLogOpen: true }));
      expect(ui.getByTestId("via").props.children).toBe("held");
      await ui.rerender(createElement(App, { plusLogOpen: false }));
      expect(ui.getByTestId("via").props.children).toBe("free");
      await ui.unmount();
    } finally {
      flags.fuelPastDay = before;
    }
  });
});
