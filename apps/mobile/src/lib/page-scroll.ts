// When a screen's scroll view last moved. Read at a tap by rules that need to know whether the page moved under the
// finger (unseenRemoval in core): a scroll just after a removal counts as the list moving, even if a measurement of
// where the list is has not caught up with it yet. Made once per screen and held in state (`useState(pageWatch)`), so
// nothing here is a ref read while drawing.
import type { ScrollWatchProps } from "@/ui/Screen";

/** The scroll view props that feed a page watch (`Screen`'s own type): pass them to `Screen` as `scrollWatch`. */
export type { ScrollWatchProps };

/** The page now: when it last scrolled (`performance.now()`), or null if it has not since the screen opened. */
export type PageNow = { scrolledAt: number | null };

export type PageWatch = { props: ScrollWatchProps; now: () => PageNow };

export function pageWatch(): PageWatch {
  let scrolledAt: number | null = null;
  return {
    props: {
      onScroll: () => {
        scrolledAt = performance.now();
      },
    },
    now: () => ({ scrolledAt }),
  };
}
