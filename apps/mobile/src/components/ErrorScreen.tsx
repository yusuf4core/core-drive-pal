import { t } from "@/lib/i18n";
import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { Button, space, Text, useColours } from "@/ui";

type Props = { title?: string; message?: string; onRetry: () => void; error?: unknown };

/** A friendly full-screen error with Try again. The error itself goes to the console. */
export function ErrorScreen({ title = "Something went wrong", message = "Check your connection and try again. Nothing you entered is lost.", onRetry, error }: Props) {
  const c = useColours();
  useEffect(() => {
    if (error) console.error(error);
  }, [error]);
  return (
    <View accessibilityRole="alert" style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg, padding: space.xxl, backgroundColor: c.bg }}>
      <Text variant="heading" align="center">{title}</Text>
      <Text tone="muted" align="center">{message}</Text>
      <Button label={t("screens:components.errorScreen.tryAgain")} onPress={onRetry} />
    </View>
  );
}

/** For route files: `export { RouteErrorBoundary as ErrorBoundary }`. */
export function RouteErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorScreen error={error} onRetry={() => void retry()} />;
}
