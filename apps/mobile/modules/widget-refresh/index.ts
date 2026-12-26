import { requireOptionalNativeModule } from "expo";

type Native = {
  /** Sets the redraw for the next midnight, after new figures are given to the widget. */
  armMidnight(): void;
};

/**
 * Android only: redraws the home-screen widgets without the app (modules/widget-refresh). Null on iPhone, whose
 * widget timeline does this, and in builds from before it was added.
 */
export const WidgetRefresh = requireOptionalNativeModule<Native>("FourCoreWidgetRefresh");
