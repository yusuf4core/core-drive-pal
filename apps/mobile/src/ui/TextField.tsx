import { t } from "@/lib/i18n";
import { Eye, EyeOff } from "lucide-react-native";
import { type ComponentProps, useState } from "react";
import { TextInput, View } from "react-native";
import { useAnnounce } from "./announce";
import { IconButton } from "./IconButton";
import { Text } from "./Text";
import { useColours } from "./theme";
import { fonts, radius, space, touch } from "./tokens";

type Props = ComponentProps<typeof TextInput> & {
  label: string;
  hint?: string;
  error?: string | null;
  /** Raise it each time the member tries to send the form, so an error that has not changed is said again. */
  attempt?: number;
};

/**
 * A labelled text field. An error replaces the hint on screen and joins the field's spoken label, so VoiceOver and
 * TalkBack say it with the field even with hints off. It is also said once on its own: while the member is typing,
 * only after a pause; at once when they leave the field or submit. A password field has a switch at the end to show
 * what was typed.
 */
export function TextField({ label, hint, error, attempt, style, secureTextEntry, accessibilityLabel, accessibilityHint, onFocus, onBlur, onSubmitEditing, ...rest }: Props) {
  const c = useColours();
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const { flush } = useAnnounce(error, { focused, input: rest.value, attempt });
  const password = !!secureTextEntry;
  const name = accessibilityLabel ?? label;
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <View style={{ justifyContent: "center" }}>
        <TextInput
          placeholderTextColor={c.textMuted}
          maxFontSizeMultiplier={2}
          style={[
            { minHeight: 52, borderRadius: radius.inner, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, color: c.text, paddingHorizontal: space.lg, fontFamily: fonts.body, fontSize: 16 },
            password ? { paddingEnd: touch + space.xs } : null,
            style,
          ]}
          {...rest}
          accessibilityLabel={error ? t("screens:ui.access.fieldWithError", { name, error }) : name}
          accessibilityHint={accessibilityHint ?? hint}
          secureTextEntry={password && !shown}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          onSubmitEditing={(e) => {
            flush();
            onSubmitEditing?.(e);
          }}
        />
        {password ? (
          <IconButton
            icon={shown ? <EyeOff size={20} color={c.textMuted} /> : <Eye size={20} color={c.textMuted} />}
            label={t("screens:ui.access.showPassword")}
            toggled={shown}
            variant="plain"
            onPress={() => setShown((s) => !s)}
            style={{ position: "absolute", end: space.xxs }}
          />
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" tone="danger">{error}</Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">{hint}</Text>
      ) : null}
    </View>
  );
}
