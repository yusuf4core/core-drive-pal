import { t } from "@/lib/i18n";
import { Eye, EyeOff } from "lucide-react-native";
import { type ComponentProps, type ComponentRef, useRef, useState } from "react";
import { Platform, TextInput, View } from "react-native";
import { useAnnounce } from "./announce";
import { armSecure, secureChange, secureKey, secureSelection, type Guard } from "./secure-text";
import { IconButton } from "./IconButton";
import { Text } from "./Text";
import { useColours } from "./theme";
import { BODY_MAX_FONT_SCALE, fonts, radius, space, touch } from "./tokens";

type Props = ComponentProps<typeof TextInput> & {
  label: string;
  hint?: string;
  error?: string | null;
  /** The form's submit count: on a submit, an error here moves screen reader focus to this field. */
  attempt?: number;
  /** Another field's error comes first on this submit (`firstError`), so this one keeps quiet. */
  quiet?: boolean;
};

/**
 * A labelled text field. An error replaces the hint on screen and joins the field's spoken label, so VoiceOver and
 * TalkBack say it with the field even with hints off; the red line itself is hidden from them, so it is not read
 * twice. While the member types the error is said after a pause; on leaving the field or Return at once; on a submit
 * screen reader focus moves to the field (announcer.ts). A password field has a switch at the end to show it.
 */
export function TextField({ label, hint, error, attempt, quiet, style, secureTextEntry, accessibilityLabel, accessibilityHint, onFocus, onBlur, onSubmitEditing, onChangeText, onKeyPress, onSelectionChange, ref, ...rest }: Props) {
  const c = useColours();
  // Our own handle on the input (for screen reader focus), passed on to a caller's ref (useFieldChain) as well.
  const input = useRef<ComponentRef<typeof TextInput> | null>(null);
  const setRef = (node: ComponentRef<typeof TextInput> | null) => {
    input.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as { current: ComponentRef<typeof TextInput> | null }).current = node;
  };
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const { flush, region } = useAnnounce(error, { focused, input: rest.value, attempt, quiet, field: input });
  const password = !!secureTextEntry;
  const name = accessibilityLabel ?? label;
  // iOS empties a hidden password on the next keystroke after it is hidden while the field has focus; secure-text.ts
  // puts it back. Only a password field, only on iOS, only while the password is hidden.
  const secureGuard = useRef<Guard>(null);
  const selection = useRef({ start: 0, end: 0 });
  // The text as iOS last sent it: the caret is measured against this, since the value prop lags a render behind.
  const nativeText = useRef("");
  const guarded = password && Platform.OS === "ios" && !shown;
  return (
    <View style={{ gap: space.xs }}>
      {/* The field says its own name, so a swipe does not read the label and then the field with the same word. */}
      <Text variant="label" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{label}</Text>
      <View style={{ justifyContent: "center" }}>
        <TextInput
          ref={setRef}
          placeholderTextColor={c.textMuted}
          maxFontSizeMultiplier={BODY_MAX_FONT_SCALE}
          style={[
            { minHeight: 52, borderRadius: radius.inner, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, color: c.text, paddingHorizontal: space.lg, fontFamily: fonts.body, fontSize: 16 },
            password ? { paddingEnd: touch + space.xs } : null,
            style,
          ]}
          {...rest}
          accessibilityLabel={error ? t("screens:ui.access.fieldWithError", { name, error }) : name}
          accessibilityHint={error ? undefined : (accessibilityHint ?? hint)}
          secureTextEntry={password && !shown}
          onChangeText={(text) => {
            nativeText.current = text;
            let next = text;
            if (guarded) ({ text: next, guard: secureGuard.current } = secureChange(secureGuard.current, text));
            else secureGuard.current = null;
            onChangeText?.(next);
          }}
          onFocus={(e) => {
            nativeText.current = rest.value ?? "";
            setFocused(true);
            onFocus?.(e);
          }}
          onKeyPress={(e) => {
            const { start, end } = selection.current;
            const atEnd = start === end && end === nativeText.current.length;
            secureGuard.current = guarded ? secureKey(secureGuard.current, e.nativeEvent.key, atEnd) : null;
            onKeyPress?.(e);
          }}
          onSelectionChange={(e) => {
            selection.current = e.nativeEvent.selection;
            secureGuard.current = secureSelection(secureGuard.current, e.nativeEvent.selection, nativeText.current.length);
            onSelectionChange?.(e);
          }}
          onBlur={(e) => {
            secureGuard.current = null;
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
            onPress={() => {
              // Showing disarms the guard; hiding while focused arms it (iOS empties the field on the next keystroke).
              nativeText.current = rest.value ?? "";
              secureGuard.current = password && Platform.OS === "ios" && shown && focused ? armSecure(rest.value) : null;
              setShown((s) => !s);
            }}
            style={{ position: "absolute", end: space.xxs }}
          />
        ) : null}
      </View>
      {error ? (
        // Already in the field's label: hidden from screen readers so a swipe does not read it a second time.
        <Text variant="caption" tone="danger" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">{hint}</Text>
      ) : null}
      {region}
    </View>
  );
}
