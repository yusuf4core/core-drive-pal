import { Check } from "lucide-react-native";
import { Children, Fragment, type ReactNode } from "react";
import { Platform, Pressable, Switch, useWindowDimensions, View } from "react-native";
import { radioRole } from "./roles";
import { Text } from "./Text";
import { useColours } from "./theme";
import { disabledOpacity, radius, space } from "./tokens";
import { ChevronRight } from "./icons";

/** Grouped rows on one surface with hairline dividers, like the web app's grouped lists. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const c = useColours();
  const rows = Children.toArray(children);
  return (
    <View style={{ gap: space.sm }}>
      {title ? <Text variant="label" tone="muted" accessibilityRole="header" style={{ paddingHorizontal: space.xs }}>{title}</Text> : null}
      <View style={{ backgroundColor: c.surface, borderRadius: radius.card, overflow: "hidden" }}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={{ height: 1, backgroundColor: c.border, marginHorizontal: space.lg }} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  label: string;
  detail?: string;
  /** The detail at full length, for a detail whose last line matters (a status under a description). */
  detailWhole?: boolean;
  value?: string;
  icon?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  /** One of a set of choices: shows a check when chosen, instead of a chevron. */
  selected?: boolean;
  /** An on/off setting: shows a switch, and the whole row flips it. */
  toggle?: { value: boolean; onChange: (next: boolean) => void };
  /** What VoiceOver reads, when the label, value and detail don’t say it well. */
  accessibilityLabel?: string;
  /** What happens on activation, when the label doesn’t make it clear. */
  accessibilityHint?: string;
  /** Shown but not usable for now (for example while something runs): VoiceOver says “dimmed”. */
  disabled?: boolean;
  /** Something on this row went wrong (for example its save failed): shown in place of the detail, in the danger tone. */
  error?: string;
};

export function ListRow({ label, detail, detailWhole = false, value, icon, onPress: press, destructive = false, selected, toggle, accessibilityLabel, accessibilityHint, disabled = false, error }: RowProps) {
  const choice = selected !== undefined;
  const c = useColours();
  // At large text the value goes under the label, so neither is cut short.
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const onPress = disabled ? undefined : toggle ? () => toggle.onChange(!toggle.value) : press;
  return (
    <Pressable
      onPress={onPress}
      // Only a row turned off is disabled (read as dimmed). A row that is only shown is text, not a dimmed button.
      disabled={disabled}
      accessible
      // The detail often says what a setting means, so it is part of the label: hints come after a pause, or not at all.
      accessibilityLabel={accessibilityLabel ?? [label, value, error ?? detail].filter(Boolean).join(", ")}
      accessibilityHint={accessibilityHint}
      // A choice is selected or not (ui/roles.ts).
      {...(choice && !toggle ? radioRole(selected === true, { disabled }) : {
        accessibilityRole: toggle ? "switch" : onPress || disabled ? "button" : "text",
        accessibilityState: toggle ? { checked: toggle.value, disabled } : disabled ? { disabled } : undefined,
      })}
      style={({ pressed }) => [
        { minHeight: 56, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: "row", alignItems: "center", gap: space.md },
        pressed && onPress && { backgroundColor: c.pressed },
        // Dimmed on screen as VoiceOver says it is.
        disabled && { opacity: disabledOpacity },
      ]}
    >
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" tone={destructive ? "danger" : "default"} numberOfLines={stacked ? undefined : 2}>{label}</Text>
        {error ? <Text variant="caption" tone="danger">{error}</Text> : detail ? <Text variant="caption" tone="muted" numberOfLines={stacked || detailWhole ? undefined : 2}>{detail}</Text> : null}
        {value && stacked ? <Text variant="body" tone="muted">{value}</Text> : null}
      </View>
      {/* Long languages: the label and value wrap to two lines rather than cutting each other short. */}
      {value && !stacked ? <Text variant="body" tone="muted" numberOfLines={2} style={{ maxWidth: "45%", flexShrink: 1 }}>{value}</Text> : null}
      {choice ? (selected ? <Check size={20} color={c.accentText} /> : <View style={{ width: 20 }} />) : null}
      {/* Android tints the thumb with the system accent unless told: on, it is the white the accentMark track is made for. */}
      {toggle ? <Switch value={toggle.value} onValueChange={toggle.onChange} trackColor={{ true: c.accentMark }} thumbColor={Platform.OS === "android" && toggle.value ? c.onAccent : undefined} importantForAccessibility="no" accessibilityElementsHidden /> : null}
      {onPress && !destructive && !choice && !toggle ? <ChevronRight size={18} color={c.textMuted} /> : null}
    </Pressable>
  );
}
