// While the recap or Wrapped loads, or when it could not: the same frame as the cards, with Close always there.
import { t } from "@/lib/i18n";
import { X } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, IconButton, space, Text, useColours } from "@/ui";

type Props = { title: string; error: boolean; onRetry: () => void; onClose: () => void };

export function StoryLoading({ title, error, onRetry, onClose }: Props) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text variant="label" tone="muted">
          {title}
        </Text>
        <IconButton icon={<X size={22} color={c.text} />} label={t("recap:screen.close")} onPress={onClose} variant="plain" />
      </View>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg, paddingHorizontal: space.lg }}>
        {error ? (
          <>
            <Text variant="body" tone="muted" align="center">
              {t("recap:screen.error")}
            </Text>
            <Button label={t("recap:screen.retry")} variant="secondary" onPress={onRetry} />
          </>
        ) : (
          <>
            <ActivityIndicator color={c.textMuted} accessibilityElementsHidden importantForAccessibility="no" />
            <Text variant="caption" tone="muted">
              {t("recap:screen.loading")}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
