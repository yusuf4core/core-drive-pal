import { t as tx } from "@/lib/i18n";
import { cleanEmailCode, EMAIL_CODE_LENGTH } from "@4core/core/email-code";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { fonts, space, Text, useColours } from "@/ui";

type Props = {
  value: string;
  onChange: (code: string) => void;
  /** Called once all digits are in, typed, pasted or picked from the keyboard suggestion. */
  onComplete?: (code: string) => void;
  error?: boolean;
  autoFocus?: boolean;
  editable?: boolean;
};

// One real text field sits over the boxes, so iOS can offer the code from Mail above the keyboard
// (textContentType oneTimeCode) and a pasted "123 456" or "Your code: 123456" still fills every box.
export function CodeField({ value, onChange, onComplete, error = false, autoFocus = true, editable = true }: Props) {
  const c = useColours();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const completed = useRef<string | null>(null);

  useEffect(() => {
    if (value.length === EMAIL_CODE_LENGTH && completed.current !== value) {
      completed.current = value;
      onComplete?.(value);
    }
    if (value.length < EMAIL_CODE_LENGTH) completed.current = null;
  }, [value, onComplete]);

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <View style={{ flexDirection: "row", gap: space.sm, justifyContent: "center" }}>
        {Array.from({ length: EMAIL_CODE_LENGTH }, (_, i) => {
          const digit = value[i] ?? "";
          const active = focused && editable && (i === value.length || (i === EMAIL_CODE_LENGTH - 1 && value.length === EMAIL_CODE_LENGTH));
          return (
            <View
              key={i}
              style={{
                flex: 1,
                maxWidth: 52,
                aspectRatio: 0.82,
                borderRadius: 14,
                borderWidth: active ? 2 : 1.5,
                // The box waiting for the next digit stands out at 3:1 or more from the others in every mode, Increase Contrast
                // included: the others take the track grey, which Increase Contrast does not push towards the mark.
                borderColor: error ? c.danger : active ? c.accentMark : c.track,
                backgroundColor: c.surface,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 38, color: c.text }}>
                {digit}
              </Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(t) => {
          // A paste or keyboard suggestion with a whole code replaces what was there.
          const added = cleanEmailCode(t.startsWith(value) ? t.slice(value.length) : t);
          onChange(added.length === EMAIL_CODE_LENGTH ? added : cleanEmailCode(t));
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        editable={editable}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        importantForAutofill="yes"
        accessibilityLabel={tx("screens:components.codeField.digitCode", { EMAIL_CODE_LENGTH })}
        accessibilityValue={{ text: value ? value.split("").join(" ") : tx("screens:components.codeField.empty") }}
        caretHidden
        contextMenuHidden={false}
        selectionColor="transparent"
        style={[StyleSheet.absoluteFill, { color: "transparent", opacity: 0.02, fontSize: 1 }]}
      />
    </Pressable>
  );
}
