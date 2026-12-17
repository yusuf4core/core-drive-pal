// The Today greeting, kept current: it changes on the boundary if the app stays open,
// and is worked out again whenever the app comes back to the front.
import { greeting, msUntilGreetingChanges } from "@4core/core/greeting";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** The phone's time, refreshed at each greeting boundary and on return from the background. */
export function useGreetingClock(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // A second past the boundary, so a timer that fires a touch early still lands in the new part of the day.
    const timer = setTimeout(() => setNow(new Date()), msUntilGreetingChanges(now) + 1000);
    return () => clearTimeout(timer);
  }, [now]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") setNow(new Date());
    });
    return () => sub.remove();
  }, []);

  return now;
}

export function useGreeting(firstName?: string | null): string {
  return greeting(useGreetingClock(), firstName);
}
