import { Check, ChevronRight } from "lucide-react-native";
import { Children, Fragment, type ReactNode } from "react";
import { Pressable, Switch, View } from "react-native";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

/** Grouped rows on one surface with hairline dividers, like the web app's grouped lists. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const c = useColours();
  const rows = Children.toArray(children);
  return (
    <View style={{ gap: space.sm }}>
      {title ? <Text variant="label" tone="muted" style={{ paddingHorizontal: space.xs }}>{title}</Text> : null}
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
  value?: string;
  icon?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  /** One of a set of choices: shows a check when chosen, instead of a chevron. */
  selected?: boolean;
  /** An on/off setting: shows a switch, and the whole row flips it. */
  toggle?: { value: boolean; onChange: (next: boolean) => void };
};

export function ListRow({ label, detail, value, icon, onPress: press, destructive = false, selected, toggle }: RowProps) {
  const choice = selected !== undefined;
  const c = useColours();
  const onPress = toggle ? () => toggle.onChange(!toggle.value) : press;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={toggle ? "switch" : choice ? "radio" : onPress ? "button" : undefined}
      accessibilityState={toggle ? { checked: toggle.value } : choice ? { selected } : undefined}
      style={({ pressed }) => [{ minHeight: 56, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: "row", alignItems: "center", gap: space.md }, pressed && { backgroundColor: c.pressed }]}
    >
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" tone={destructive ? "danger" : "default"} numberOfLines={1}>{label}</Text>
        {detail ? <Text variant="caption" tone="muted" numberOfLines={2}>{detail}</Text> : null}
      </View>
      {value ? <Text variant="body" tone="muted">{value}</Text> : null}
      {choice ? (selected ? <Check size={20} color={c.accentText} /> : <View style={{ width: 20 }} />) : null}
      {toggle ? <Switch value={toggle.value} onValueChange={toggle.onChange} trackColor={{ true: c.accent }} importantForAccessibility="no" accessibilityElementsHidden /> : null}
      {onPress && !destructive && !choice && !toggle ? <ChevronRight size={18} color={c.textMuted} /> : null}
    </Pressable>
  );
}
