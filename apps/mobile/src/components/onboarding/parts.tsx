// Building blocks for the onboarding screens, matching the retired web demo (apps/web, in git history).
import { t } from "@/lib/i18n";
import { Check, Info } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Button, palette, ChevronLeft, ErrorText, fixed, fonts, KeyboardScroll, NumberPadToolbar, radius, space, Text, useAnnounce, useColours, useFooterInForm, useKeyboardOpen } from "@/ui";

/** Display heading: Saira bold, as the web h1. */
export function Title({ children }: { children: ReactNode }) {
  return (
    <Text variant="display" accessibilityRole="header" style={{ fontSize: 34, lineHeight: 46 }} maxFontSizeMultiplier={1.5}>
      {children}
    </Text>
  );
}

export function Sub({ children, center = false }: { children: ReactNode; center?: boolean }) {
  return <Text tone="muted" align={center ? "center" : undefined}>{children}</Text>;
}

/** `label`: “Step 3 of 7” on a question screen. `onSkip`: a Skip button top right, on every question but the birthday. */
export type Frame = { progress: { value: number; total: number; label?: string | null } | null; onBack?: (() => void) | null; onSkip?: (() => void) | null; top?: ReactNode };

const FADE = 28;

/**
 * The frame every step sits in: progress bar, back button, scrolling content and actions pinned below. While the
 * keyboard is up, and at accessibility text sizes, the actions join the end of the form instead, so they never sit
 * over a field or take the screen from it.
 */
export function StepFrame({ progress, onBack, onSkip, top, children, footer, numberPad = false }: Frame & { children: ReactNode; footer: ReactNode; /** Fields with a number pad: previous, next and Done above it. */ numberPad?: boolean }) {
  const c = useColours();
  const [footerHeight, setFooterHeight] = useState(0);
  const typing = useKeyboardOpen();
  const inline = useFooterInForm();
  const actions = <View style={{ gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.lg, backgroundColor: c.bg }}>{footer}</View>;
  return (
    <>
    <SafeAreaView edges={["top", "bottom", "left", "right"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.md }}>
          {progress ? <ProgressBar {...progress} /> : null}
          <View style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            {onBack ? (
              <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t("screens:onboarding.parts.back")} hitSlop={8} style={{ width: 44, height: 44, marginStart: -10, alignItems: "center", justifyContent: "center" }}>
                <ChevronLeft size={24} color={c.text} />
              </Pressable>
            ) : (
              <View />
            )}
            {progress?.label ? <Text variant="label" tone="muted" style={onSkip ? { flex: 1, textAlign: "center" } : undefined}>{progress.label}</Text> : null}
            {onSkip ? (
              <Pressable onPress={onSkip} accessibilityRole="button" accessibilityLabel={t("screens:onboarding.parts.skipThisQuestion")} hitSlop={8} style={({ pressed }) => [{ minHeight: 44, minWidth: 44, marginEnd: -6, paddingHorizontal: 6, alignItems: "flex-end", justifyContent: "center" }, pressed && { opacity: 0.6 }]}>
                <Text variant="bodyStrong" tone="accent">{t("screens:onboarding.parts.skip")}</Text>
              </Pressable>
            ) : null}
            {top}
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <KeyboardScroll
            contentContainerStyle={{ flexGrow: 1, paddingBottom: inline ? 0 : footerHeight + space.xl }}
            scrollIndicatorInsets={{ bottom: inline ? 0 : footerHeight }}
          >
            {/* While typing, the actions follow the fields directly, so the clear space under a field shows them. */}
            <View style={{ flexGrow: typing ? 0 : 1, paddingHorizontal: space.xl, gap: space.xl }}>{children}</View>
            {inline ? <View style={{ marginTop: space.sm }}>{actions}</View> : null}
          </KeyboardScroll>
          {/* Pinned above the safe area up to the largest standard text size. Content scrolls behind it, fading out above it. */}
          {inline ? null : <View pointerEvents="box-none" onLayout={(e) => setFooterHeight(Math.ceil(e.nativeEvent.layout.height))} style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
            <Svg pointerEvents="none" width="100%" height={FADE} style={{ position: "absolute", top: -FADE, left: 0, right: 0 }}>
              <Defs>
                <LinearGradient id="footer-fade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.bg} stopOpacity={0} />
                  <Stop offset="1" stopColor={c.bg} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height={FADE} fill="url(#footer-fade)" />
            </Svg>
            {actions}
          </View>}
        </View>
      </View>
    </SafeAreaView>
    {/* Outside the safe area, so it sits on the keyboard edge. */}
    {numberPad ? <NumberPadToolbar /> : null}
    </>
  );
}

export function ProgressBar({ value, total, label }: { value: number; total: number; label?: string | null }) {
  const c = useColours();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? t("screens:onboarding.parts.stepOf", { value, total })}
      accessibilityValue={{ min: 1, max: total, now: value }}
      style={{ flexDirection: "row", gap: 5 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 3, borderRadius: radius.pill, backgroundColor: i < value ? c.accentMark : c.track }} />
      ))}
    </View>
  );
}

/**
 * Continue, with one line under it saying what is still missing (continueHint in core) while it cannot be used, so a
 * grey button never stands there without a reason.
 */
/** `hint` says why a disabled Continue waits; `note` is for one that can be used but has something left (continueNote). */
export function ContinueFooter({ onPress, disabled, hint, note = null }: { onPress: () => void; disabled: boolean; hint: string | null; note?: string | null }) {
  const line = disabled ? hint : note;
  return (
    <>
      <Button label={t("screens:onboarding.steps.continue")} onPress={onPress} disabled={disabled} />
      {/* The line keeps its space when empty, so Continue does not jump (and lose a tap) as the hint goes. */}
      <Text variant="caption" tone="muted" align="center" accessibilityLiveRegion="polite" accessibilityElementsHidden={!line} importantForAccessibility={line ? "auto" : "no-hide-descendants"}>
        {line || " "}
      </Text>
    </>
  );
}

/** A text button for secondary actions: "I already have an account", "Change". */
export function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [{ minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: space.md }, pressed && { opacity: 0.6 }]}>
      <Text variant="bodyStrong" tone="muted" align="center">{label}</Text>
    </Pressable>
  );
}

/** A large choice card, as the web goal buttons. */
export function OptionCard({ label, desc, selected, onPress }: { label: string; desc?: string; selected: boolean; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={desc ? `${label}. ${desc}` : label}
      style={({ pressed }) => [
        { padding: 18, borderRadius: radius.card, borderWidth: selected ? 2 : 1, borderColor: selected ? c.accentMark : c.border, backgroundColor: selected ? c.accentSoft : c.surface, gap: space.xs },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Text variant="subheading">{label}</Text>
      {desc ? <Text tone="muted">{desc}</Text> : null}
    </Pressable>
  );
}

/** A pill row with a value on the right, as the web time slot buttons. */
export function PillRow({ label, value, selected, onPress }: { label: string; value?: string; selected: boolean; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => [
        { minHeight: 52, paddingVertical: 14, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: selected ? 2 : 1, borderColor: selected ? c.accentMark : c.border, backgroundColor: selected ? c.accentSoft : c.surface, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md, flexWrap: "wrap" },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Text variant="bodyStrong" style={{ flexShrink: 1 }}>{label}</Text>
      {value ? <Text variant="data" tone="muted">{value}</Text> : null}
    </Pressable>
  );
}

/** Round number buttons in a row, as the web training days picker. */
/** `value` null: none chosen (“I don’t train yet” is). */
export function NumberPills({ options, value, onChange, label }: { options: number[]; value: number | null; onChange: (n: number) => void; label: string }) {
  const c = useColours();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", gap: space.sm }}>
      {options.map((n) => {
        const selected = n === value;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={t("screens:onboarding.parts.days", { n })}
            style={({ pressed }) => [
              { flex: 1, minHeight: 56, borderRadius: radius.pill, borderWidth: selected ? 2 : 1, borderColor: selected ? c.accentMark : c.border, backgroundColor: selected ? c.accent : c.surface, alignItems: "center", justifyContent: "center" },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text variant="title" maxFontSizeMultiplier={1.4} style={{ fontSize: 22, lineHeight: 30, color: selected ? c.onAccent : c.text }}>{n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <Text variant="subheading">{children}</Text>;
}

/** A soft card with an info icon, as the web under 18 note. */
export function InfoNote({ children, plain = false }: { children: ReactNode; plain?: boolean }) {
  const c = useColours();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, padding: plain ? 0 : 14, borderRadius: radius.card, backgroundColor: plain ? "transparent" : c.surface }}>
      <Info size={18} color={plain ? c.textMuted : c.accentText} style={{ marginTop: 2 }} />
      <Text tone="muted" style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

/** A checkbox row in a surface card, as the web consent boxes. */
export function CheckRow({ label, checked, onChange, muted = false }: { label: string; checked: boolean; onChange: (v: boolean) => void; muted?: boolean }) {
  const c = useColours();
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={({ pressed }) => [{ flexDirection: "row", alignItems: "flex-start", gap: space.md, padding: 14, borderRadius: radius.card, backgroundColor: c.surface }, pressed && { opacity: 0.85 }]}
    >
      <View style={{ width: 24, height: 24, marginTop: 1, borderRadius: 6, borderWidth: checked ? 0 : 1.5, borderColor: c.borderStrong, backgroundColor: checked ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
        {checked ? <Check size={16} color={fixed.white} strokeWidth={3} /> : null}
      </View>
      <Text tone={muted ? "muted" : "default"} style={{ flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

/**
 * A big centred number field, as the web birthday inputs. `error` is the words when the field has them (they join
 * its spoken label, as in TextField), or true when the error is said for the whole row below it.
 */
export function BigField({ label, error, ...props }: TextInputProps & { label: string; error?: string | boolean | null }) {
  const c = useColours();
  const name = props.accessibilityLabel ?? label;
  return (
    <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
      <Text variant="label" tone="muted">{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={typeof error === "string" && error ? t("screens:ui.access.fieldWithError", { name, error }) : name}
        placeholderTextColor={c.textMuted}
        maxFontSizeMultiplier={1.5}
        style={{ minHeight: 60, borderRadius: radius.inner, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, color: c.text, fontFamily: fonts.bodySemi, fontSize: 22, textAlign: "center", fontVariant: ["tabular-nums"], paddingHorizontal: space.sm }}
      />
    </View>
  );
}

/** A small red line under a question that has an error, said when it appears and on every Next (`attempt`). */
export function FieldError({ children, attempt, quiet }: { children: string; attempt?: number; quiet?: boolean }) {
  return <ErrorText attempt={attempt} quiet={quiet}>{children}</ErrorText>;
}

/** The red alert strip the web shows under the birthday fields, said when it appears and on every Next. */
export function ErrorStrip({ children, attempt }: { children: string; attempt?: number }) {
  const { region } = useAnnounce(children, { attempt });
  return (
    <View style={{ backgroundColor: palette.light.dangerSolid, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.inner }}>
      <Text variant="label" style={{ color: fixed.white }}>{children}</Text>
      {region}
    </View>
  );
}
