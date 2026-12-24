// Development preview only (fourcore://dev/plus?...&age=16): a page an under 18 sees with nothing of Plus on it says so,
// so a reviewer can tell blank on purpose from broken. A real under 18 member sees nothing at all: this is drawn only by
// the development preview (tests/components/plus-under-18-preview.test.tsx).
import { t } from "@/lib/i18n";
import { Text } from "@/ui/Text";

export function Under18PreviewNote() {
  return <Text tone="muted">{t("plus:dev.under18")}</Text>;
}
