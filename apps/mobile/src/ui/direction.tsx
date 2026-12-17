// Right to left. Layouts use start and end (marginStart, paddingEnd, left: undefined), which React Native flips in a
// right-to-left language. Icons that point a way (back, forward, next, a chevron on a row) flip too: DirectionalIcon.
// Icons that show a thing (a clock, a dumbbell) or a real direction (a compass, play) stay as they are.
import type { ComponentType } from "react";
import { I18nManager, type StyleProp, type ViewStyle } from "react-native";

/** Flips a pointing icon in a right-to-left language. */
export const mirrored = (): StyleProp<ViewStyle> => (I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined);

type IconProps = { size?: number; color?: string; strokeWidth?: number; style?: StyleProp<ViewStyle> };

/** A lucide icon that points a way, flipped in a right-to-left language. */
export function DirectionalIcon<P extends IconProps>({ icon: Icon, style, ...props }: P & { icon: ComponentType<P> }) {
  return <Icon {...(props as unknown as P)} style={[mirrored(), style]} />;
}
