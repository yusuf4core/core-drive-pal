import { Platform, type AccessibilityRole, type AccessibilityState } from "react-native";

// iOS has no checkbox, radio or tab trait. Given those roles, React Native adds the words “checkbox” or “radio button”
// to the element's value, and a tab gets no trait at all. So on iOS each one takes the role VoiceOver knows:
// - a box that is ticked or not is a toggle (VoiceOver says “switch button, on” or “off”, as a native toggle);
// - one choice of several is a button with the selected trait (“selected”, as a native segmented control);
// - a row of tabs is a tab bar, and each tab a button with the selected trait, as in a native tab bar.
// Android keeps its own checkbox, radio, tab list and tab, which TalkBack reads as such.

// Read when called, not when loaded, so a test can set the platform (tests/roles-platform.test.ts).
const isIos = () => Platform.OS === "ios";

type Role = { accessibilityRole: AccessibilityRole; accessibilityState: AccessibilityState };

/** A box that is ticked or not: a set's tick, an item to include, a consent. */
export function checkboxRole(checked: boolean, state: AccessibilityState = {}): Role {
  return { accessibilityRole: isIos() ? "switch" : "checkbox", accessibilityState: { ...state, checked } };
}

/** One choice of several: a colour, an answer, a unit. */
export function radioRole(selected: boolean, state: AccessibilityState = {}): Role {
  return isIos()
    ? { accessibilityRole: "button", accessibilityState: { ...state, selected } }
    : { accessibilityRole: "radio", accessibilityState: { ...state, checked: selected } };
}

/** The row that holds tabs, such as Plan and History. Each segment in it is a tab. */
export function tabListRole(): AccessibilityRole {
  return isIos() ? "tabbar" : "tablist";
}

/** One tab in a tab row. On iOS a button, as the segments of a native tab bar are, inside the tab bar row. */
export function tabRole(selected: boolean): Role {
  return { accessibilityRole: isIos() ? "button" : "tab", accessibilityState: { selected } };
}
