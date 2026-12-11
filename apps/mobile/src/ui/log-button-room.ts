import { createContext, useContext } from "react";

/**
 * How far above the bottom of the screen a tab's list must stop to stay clear of the floating + Log button. The tabs
 * layout measures it from the window's own safe area: inside a tab, the safe area already counts the tab bar.
 * Zero outside the tabs, where there is no button.
 */
export const LogButtonRoom = createContext(0);
export const useLogButtonRoom = () => useContext(LogButtonRoom);
