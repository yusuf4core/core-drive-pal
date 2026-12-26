// What a screen's scroll view last said about the page: how far it can still scroll down, and when it last moved.
// Read at a tap by rules that need to know whether the page moved under the finger (unseenRemoval in core). Made once
// per screen and held in state (`useState(pageWatch)`), so nothing here is a ref read while drawing.
import { pageRoomBelow, type PageMetrics } from "@4core/core/repeat-tap";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/** The scroll view props that feed a page watch: pass them to `Screen` as `scrollWatch`. */
export type ScrollWatchProps = {
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onContentSizeChange: (width: number, height: number) => void;
  onLayout: (e: LayoutChangeEvent) => void;
};

/** The page now: how far it can still scroll down (null until it has said where it is) and when it last scrolled. */
export type PageNow = { roomBelow: number | null; scrolledAt: number | null };

export type PageWatch = { props: ScrollWatchProps; now: () => PageNow };

export function pageWatch(): PageWatch {
  const metrics: PageMetrics = {};
  let scrolledAt: number | null = null;
  return {
    props: {
      onScroll: (e) => {
        const { contentOffset, contentSize, layoutMeasurement, contentInset } = e.nativeEvent;
        metrics.offset = contentOffset.y;
        metrics.contentHeight = contentSize.height;
        metrics.viewHeight = layoutMeasurement.height;
        metrics.insetBottom = contentInset?.bottom ?? 0;
        scrolledAt = performance.now();
      },
      onContentSizeChange: (_width, height) => {
        metrics.contentHeight = height;
      },
      onLayout: (e) => {
        metrics.viewHeight = e.nativeEvent.layout.height;
      },
    },
    now: () => ({ roomBelow: pageRoomBelow(metrics), scrolledAt }),
  };
}
