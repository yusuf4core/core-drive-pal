import { t } from "@/lib/i18n";
import { Eye, EyeOff } from "lucide-react-native";
import { type ComponentProps, useState } from "react";
import { TextInput, View } from "react-native";
import { useAnnounce } from "./announce";
import { IconButton } from "./IconButton";
import { Text } from "./Text";
import { useColours } from "./theme";
import { fonts, radius, space, touch } from "./tokens";

type Props = ComponentProps<typeof TextInput> & { label: string; hint?: string; error?: string | null };

/**
 * A labelled text field. An error replaces the hint, is read out as soon as it appears, and stays in the field's hint
 * so VoiceOver repeats it on the field. A password field has a button at the end to show what was typed.
 */
export function TextField({ label, hint, error, style, secureTextEntry, accessibilityHint, ...rest }: Props) {
  const c = useColours();
  const [shown, setShown] = useState(false);
  useAnnounce(error);
  const password = !!secureTextEntry;
  const fieldHint = error ? [error, accessibilityHint].filter(Boolean).join(" ") : accessibilityHint;
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <View style={{ justifyContent: "center" }}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.textMuted}
          maxFontSizeMultiplier={2}
          style={[
            { minHeight: 52, borderRadius: radius.inner, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, color: c.text, paddingHorizontal: space.lg, fontFamily: fonts.body, fontSize: 16 },
            password ? { paddingEnd: touch + space.xs } : null,
            style,
          ]}
          {...rest}
          secureTextEntry={password && !shown}
          accessibilityHint={fieldHint}
        />
        {password ? (
          <IconButton
            icon={shown ? <EyeOff size={20} color={c.textMuted} /> : <Eye size={20} color={c.textMuted} />}
            label={shown ? t("screens:ui.access.hidePassword") : t("screens:ui.access.showPassword")}
            variant="plain"
            onPress={() => setShown((s) => !s)}
            style={{ position: "absolute", end: space.xxs }}
          />
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="assertive">{error}</Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">{hint}</Text>
      ) : null}
    </View>
  );
}
