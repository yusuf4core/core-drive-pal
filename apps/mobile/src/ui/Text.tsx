import { Text as RNText, type TextProps } from "react-native";
import { useColours } from "./theme";
import { type as typeScale, type TypeVariant } from "./tokens";

type Props = TextProps & { variant?: TypeVariant; tone?: "default" | "muted" | "accent" | "danger" | "onAccent"; align?: "left" | "center" | "right" };

export function Text({ variant = "body", tone = "default", align, style, ...rest }: Props) {
  const c = useColours();
  const color = { default: c.text, muted: c.textMuted, accent: c.accentText, danger: c.danger, onAccent: c.onAccent }[tone];
  return <RNText {...rest} style={[typeScale[variant], { color, textAlign: align }, style]} />;
}
