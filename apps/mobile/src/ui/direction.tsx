// Right to left. Layouts use start and end (marginStart, paddingEnd, start: 0), which React Native flips in a
// right-to-left language. Icons that point a way flip too: ChevronLeft, ChevronRight and Send from "@/ui" (icons.tsx).
// Physical things stay put: photos, maps, the GPS route, share images and the + Log button's chosen side.
import { I18nManager, type StyleProp, type ViewStyle } from "react-native";

/** Flips something that points a way in a right-to-left language. */
export const mirrored = (): StyleProp<ViewStyle> => (I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined);
