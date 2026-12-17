import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";
import { IconButton, Screen, space, Text, useColours } from "@/ui";

type Props = { title: string; intro?: string; back?: boolean; children: ReactNode };

export function AuthLayout({ title, intro, back = true, children }: Props) {
  const c = useColours();
  return (
    <Screen
      edges={["top", "bottom", "left", "right"]}
      header={
        back ? (
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
            <IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:components.authLayout.back")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
          </View>
        ) : null
      }
      contentStyle={{ paddingTop: back ? space.lg : space.huge }}
    >
      <View style={{ gap: space.sm, marginBottom: space.sm }}>
        <Text variant="display">{title}</Text>
        {intro ? <Text tone="muted">{intro}</Text> : null}
      </View>
      {children}
    </Screen>
  );
}
