// Development only: language tools. Open from Profile > Developer, or fourcore://dev/language in a development build.
// The pseudo-language makes every string about 40% longer and accented, in brackets: text that stays plain English is
// still hard-coded, and text that is cut off needs room. Force right to left mirrors every layout (the app restarts).
import { Redirect, router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { I18nManager } from "react-native";
import { LanguageList } from "@/components/LanguageList";
import { setForceRtl, setPseudoLanguage, useDevLanguage } from "@/lib/language";
import { DirectionalIcon, Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours } from "@/ui";

export default function LanguageTools() {
  const c = useColours();
  const dev = useDevLanguage();
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen header={<Header title="Language tools" left={<IconButton icon={<DirectionalIcon icon={ChevronLeft} size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Checks">
        <ListRow label="Pseudo-language" detail="Every string about 40% longer, accented and in brackets." toggle={{ value: dev.pseudo, onChange: setPseudoLanguage }} />
        <ListRow label="Force right to left" detail={`Mirrors every layout. Restarts the app. Now ${I18nManager.isRTL ? "right to left" : "left to right"}.`} toggle={{ value: dev.rtl, onChange: setForceRtl }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>The pseudo-language wins over the language below while it is on.</Text>
      <LanguageList />
    </Screen>
  );
}
