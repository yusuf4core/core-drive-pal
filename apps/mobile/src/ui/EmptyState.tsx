import type { ReactNode } from "react";
import { View } from "react-native";
import { Button } from "./Button";
import { Text } from "./Text";
import { space } from "./tokens";

type Props = { title: string; body?: string; icon?: ReactNode; action?: { label: string; onPress: () => void } };

export function EmptyState({ title, body, icon, action }: Props) {
  return (
    <View style={{ alignItems: "center", gap: space.md, paddingVertical: space.huge, paddingHorizontal: space.xxl }}>
      {icon}
      <Text variant="heading" align="center">{title}</Text>
      {body ? <Text tone="muted" align="center">{body}</Text> : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}
