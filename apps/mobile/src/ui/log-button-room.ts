import type { LogButtonSide } from "@4core/core/display";
import { createContext, useContext } from "react";

/**
 * Where the floating + Log button sits, for the tab screens under it. `bottom` is how far above the bottom of the
 * screen a tab's list must stop to stay clear of it; the tabs layout measures it from the window's own safe area
 * (inside a tab, the safe area already counts the tab bar). `side` is the edge it floats on. Outside the tabs there
 * is no button: bottom is zero and side is null.
 */
export type LogButtonPlacement = { bottom: number; side: LogButtonSide | null };
export const LogButtonRoom = createContext<LogButtonPlacement>({ bottom: 0, side: null });
export const useLogButtonRoom = () => useContext(LogButtonRoom);
