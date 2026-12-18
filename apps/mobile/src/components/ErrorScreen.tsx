import { t } from "@/lib/i18n";
import { reportError } from "@/lib/monitoring";
import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { Button, space, Text, useColours } from "@/ui";

type Props = { title?: string; message?: string; onRetry: () => void; error?: unknown };

/** A friendly full-screen error with Try again. The error itself goes to the console and to crash reports. */
export function ErrorScreen({ title = t("errors:screen.title"), message = t("errors:screen.message"), onRetry, error }: Props) {
  const c = useColours();
  useEffect(() => {
    if (!error) return;
    console.error(error);
    reportError(error);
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
