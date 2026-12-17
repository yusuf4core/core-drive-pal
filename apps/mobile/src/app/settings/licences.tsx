// Open-source licences, generated from our dependencies by scripts/licences.mjs (bun run licences).
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Linking, View } from "react-native";
import licences from "@/data/licences.json";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours } from "@/ui";

type Licence = { name: string; version: string; licence: string; url: string | null; text: string | null; note?: string };

export default function LicencesScreen() {
  const c = useColours();
  const [open, setOpen] = useState<string | null>(null);
  const list = licences as Licence[];
  const shown = list.find((l) => l.name === open);
  return (
    <Screen header={<Header title={shown ? shown.name : t("screens:settings.licences.openSourceLicences")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.licences.back")} onPress={() => (shown ? setOpen(null) : router.back())} />} />}>
      {shown ? (
        <View style={{ gap: space.md }}>
          <Text tone="muted">{`${shown.version}, ${shown.licence}`}</Text>
          {shown.note ? <Text>{shown.note}</Text> : null}
          {shown.url ? <Text tone="accent" onPress={() => void Linking.openURL(shown.url!)} accessibilityRole="link">{shown.url}</Text> : null}
          {shown.text ? <Text variant="caption">{shown.text}</Text> : <Text tone="muted">{t("screens:settings.licences.seeTheLinkForThe")}</Text>}
        </View>
      ) : (
        <>
          <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.licences.n4coreIsBuiltWithThese")}</Text>
          <ListGroup>
            {list.map((l) => <ListRow key={l.name} label={l.name} value={l.licence} onPress={() => setOpen(l.name)} />)}
          </ListGroup>
        </>
      )}
    </Screen>
  );
}
