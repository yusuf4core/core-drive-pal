import { Platform, type AccessibilityRole, type AccessibilityState } from "react-native";

// iOS has no checkbox, radio or tab trait. Given those roles, React Native adds the words “checkbox” or “radio button”
// to the element's value, and a tab gets no trait at all. So on iOS each one takes the role VoiceOver knows:
// - a box that is ticked or not is a toggle (VoiceOver says “switch button, on” or “off”, as a native toggle);
// - one choice of several is a button with the selected trait (“selected”, as a native segmented control);
// - a row of tabs is a tab bar, so its segments are read as “tab, 1 of 2”.
// Android keeps its own checkbox, radio, tab list and tab, which TalkBack reads as such.

const ios = Platform.OS === "ios";

type Role = { accessibilityRole: AccessibilityRole; accessibilityState: AccessibilityState };

/** A box that is ticked or not: a set's tick, an item to include, a consent. */
export function checkboxRole(checked: boolean, state: AccessibilityState = {}): Role {
  return { accessibilityRole: ios ? "switch" : "checkbox", accessibilityState: { ...state, checked } };
}

/** One choice of several: a colour, an answer, a unit. */
export function radioRole(selected: boolean, state: AccessibilityState = {}): Role {
  return ios
    ? { accessibilityRole: "button", accessibilityState: { ...state, selected } }
    : { accessibilityRole: "radio", accessibilityState: { ...state, checked: selected } };
}

/** The row that holds tabs, such as Plan and History. Each segment in it is a tab. */
export const TAB_LIST_ROLE: AccessibilityRole = ios ? "tabbar" : "tablist";

/** One tab in a tab row. */
export function tabRole(selected: boolean): Role {
  return { accessibilityRole: "tab", accessibilityState: { selected } };
}
