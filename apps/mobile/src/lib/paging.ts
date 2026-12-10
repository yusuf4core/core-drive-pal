// Long lists inside a ScrollView show a page at a time and add the next page as the scroll nears the end.
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

export const PAGE_SIZE = 40;
/** How close to the end, in points, the next page starts loading: about a screen ahead. */
export const NEAR_END_PT = 800;

/** True when the scroll is within `margin` points of the end of its content. */
export function nearEnd(e: Pick<NativeScrollEvent, "contentOffset" | "contentSize" | "layoutMeasurement">, margin = NEAR_END_PT): boolean {
  return e.layoutMeasurement.height + e.contentOffset.y >= e.contentSize.height - margin;
}

/** The next count to show: one more page, never past the total. */
export function nextPage(shown: number, total: number, size = PAGE_SIZE): number {
  return Math.min(total, Math.max(shown, size) + size);
}

/** An onScroll handler that calls `onEnd` when the scroll nears the end. */
export function onNearEnd(onEnd: () => void) {
  return (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (nearEnd(e.nativeEvent)) onEnd();
  };
}
