// "Before you start": an exercise's one safety note, in a soft inset, read first and heard as one stop.
// The same on the exercise page and the session preview.
import { t } from "@/lib/i18n";
import { View } from "react-native";
import { radius, space, Text, useColours } from "@/ui";

export function SafetyNote({ note }: { note: string }) {
  const c = useColours();
  return (
    <View accessible accessibilityLabel={t("screens:library.id.beforeYouStartSpoken", { note })} style={{ backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md, gap: space.xs }}>
      <Text variant="label" tone="muted">{t("screens:library.id.beforeYouStart")}</Text>
      <Text>{note}</Text>
    </View>
  );
}
