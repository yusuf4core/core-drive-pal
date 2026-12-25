// A short list of things to do, or one line of text to type, as each phone shows it. The one place the app calls
// ActionSheetIOS and Alert.prompt (tests/option-sheet.test.ts): iOS keeps its own action sheet and prompt, and Android,
// which has neither (ActionSheetIOS is missing there and crashes; Alert.prompt does nothing, and an Alert drops any
// button past the third), gets the same choices in our bottom sheet. Mount <OptionSheetHost /> once, at the root.
import { t } from "@/lib/i18n";
import { Check } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, ActionSheetIOS, Alert, Platform, Pressable, ScrollView, View } from "react-native";
import { Button } from "./Button";
import { radioRole } from "./roles";
import { Sheet } from "./Sheet";
import { useScreenReader } from "./system-settings";
import { Text } from "./Text";
import { TextField } from "./TextField";
import { optionRequests, type Numbered } from "./option-requests";
import { useColours } from "./theme";
import { radius, space, touch } from "./tokens";

export type Option = {
  label: string;
  onPress: () => void;
  /** Removes or discards something: red, and said as such. */
  destructive?: boolean;
  /** For a picker: the value chosen now. Shown with a check on Android; iOS action sheets have no check. */
  selected?: boolean;
};
export type OptionsRequest = { title?: string; options: Option[]; onCancel?: () => void };
export type TextRequest = { title: string; message?: string; value?: string; saveLabel: string; onSave: (text: string) => void };

type Request = ({ kind: "options" } & OptionsRequest) | ({ kind: "text" } & TextRequest);
type Shown = Numbered<Request>;
// What the host shows (option-requests.ts): one request at a time, each settled once. Only while the host is mounted.
let listener: ((shown: Shown | null) => void) | null = null;
// The next frame: the sheet's window has gone, so an alert or another sheet opens on top of the screen.
const requests = optionRequests<Request>((shown) => listener?.(shown), (run) => setTimeout(run, 0));
const present = (r: Request) => {
  if (listener) requests.present(r);
};

const cancelLabel = () => t("screens:lib.choose.cancel");

/** Shows `options` with Cancel last. Cancel, Back or a tap outside runs `onCancel`. */
export function showOptions({ title, options, onCancel }: OptionsRequest): void {
  if (Platform.OS === "ios") {
    const destructive = options.flatMap((o, i) => (o.destructive ? [i] : []));
    ActionSheetIOS.showActionSheetWithOptions(
      { ...(title ? { title } : {}), options: [...options.map((o) => o.label), cancelLabel()], cancelButtonIndex: options.length, ...(destructive.length ? { destructiveButtonIndex: destructive } : {}) },
      (i) => (i >= 0 && i < options.length ? options[i]!.onPress() : onCancel?.()),
    );
    return;
  }
  present({ kind: "options", title, options, onCancel });
}

/** Asks for one line of text, starting from `value`. Save passes what was typed; Cancel, Back or a tap outside does nothing. */
export function askText({ title, message, value = "", saveLabel, onSave }: TextRequest): void {
  if (Platform.OS === "ios") {
    Alert.prompt(title, message, [{ text: cancelLabel(), style: "cancel" }, { text: saveLabel, onPress: (text?: string) => onSave(text ?? "") }], "plain-text", value);
    return;
  }
  present({ kind: "text", title, message, value, saveLabel, onSave });
}

/**
 * Android's half of showOptions and askText: the app's bottom sheet (ui/Sheet.tsx), so it follows light and dark,
 * Increase Contrast and Reduce Motion (it fades in place instead of sliding). Back and a tap outside close it as Cancel.
 * It is its own window, so TalkBack stays inside it until it closes and then returns to where it was; focus starts on
 * the first choice. A choice closes the sheet first and then runs, so what it opens (an alert, a screen, the next
 * sheet) is never under it. Each request is settled once: a double tap runs one choice, and a request that replaces an
 * open one cancels it and starts fresh (its own key, so no typed text carries over).
 */
export function OptionSheetHost() {
  const [shown, setShown] = useState<Shown | null>(requests.shown);
  useEffect(() => {
    if (Platform.OS === "ios") return;
    listener = setShown;
    return () => {
      if (listener === setShown) listener = null;
    };
  }, []);
  if (!shown) return null;
  const close = (then?: () => void) => void requests.settle(shown.id, then);
  if (shown.kind === "text") return <TextSheet key={shown.id} request={shown} close={close} />;
  return <OptionsSheet key={shown.id} request={shown} close={close} />;
}

function OptionsSheet({ request, close }: { request: OptionsRequest; close: (then?: () => void) => void }) {
  const c = useColours();
  const reader = useScreenReader();
  const first = useRef<ComponentRef<typeof View> | null>(null);
  useFirstFocus(first, reader);
  const cancel = () => close(request.onCancel);
  return (
    <Sheet visible onClose={cancel} {...(request.title ? { title: request.title } : {})}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ backgroundColor: c.surface2, borderRadius: radius.inner, overflow: "hidden" }} bounces={false}>
        {request.options.map((o, i) => (
          <View key={`${i}-${o.label}`}>
            {i > 0 ? <View style={{ height: 1, backgroundColor: c.border, marginHorizontal: space.lg }} /> : null}
            <Pressable
              ref={i === 0 ? first : undefined}
              onPress={() => close(o.onPress)}
              accessibilityLabel={o.label}
              {...(o.selected === undefined ? { accessibilityRole: "button" as const } : radioRole(o.selected))}
              style={({ pressed }) => ({ minHeight: Math.max(touch, 56), paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: pressed ? c.pressed : "transparent" })}
            >
              <Text variant="bodyStrong" tone={o.destructive ? "danger" : "default"} style={{ flex: 1, minWidth: 0 }}>{o.label}</Text>
              {o.selected ? <Check size={20} color={c.accentText} /> : null}
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <Button label={cancelLabel()} variant="secondary" onPress={cancel} />
    </Sheet>
  );
}

function TextSheet({ request, close }: { request: TextRequest; close: (then?: () => void) => void }) {
  const [text, setText] = useState(request.value ?? "");
  const save = () => close(() => request.onSave(text));
  return (
    <Sheet visible onClose={() => close()} title={request.title}>
      <TextField label={request.message ?? request.title} value={text} onChangeText={setText} autoFocus returnKeyType="done" onSubmitEditing={save} />
      <View style={{ flexDirection: "row", gap: space.md }}>
        <View style={{ flex: 1 }}><Button label={cancelLabel()} variant="secondary" onPress={() => close()} /></View>
        <View style={{ flex: 1 }}><Button label={request.saveLabel} onPress={save} /></View>
      </View>
    </Sheet>
  );
}

/** With TalkBack on, focus starts on the first choice once the sheet is up, not on the backdrop behind it. */
function useFirstFocus(ref: { current: ComponentRef<typeof View> | null }, reader: boolean) {
  useEffect(() => {
    if (!reader) return;
    const timer = setTimeout(() => {
      if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current as never, "focus");
    }, 300);
    return () => clearTimeout(timer);
  }, [ref, reader]);
}
