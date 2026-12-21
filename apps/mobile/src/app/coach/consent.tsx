// The first time the coach or AI logging is opened: what is sent to OpenAI and why, then Agree or Not now. Without
// agreement the AI features stay off and everything else works. Saved on the account with its date; Profile >
// Privacy and safety turns it off again.
import { AI_CONSENT_COPY } from "@4core/core/coach";
import { ageOn } from "@4core/core/game-replay";
import { router, useLocalSearchParams } from "expo-router";
import { Check, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useSetAiConsent } from "@/data/coach";
import { useProfile } from "@/data/queries";
import { t } from "@/lib/i18n";
import { Button, space, Text, useColours, useToast } from "@/ui";

export default function AiConsentScreen() {
  const c = useColours();
  const toast = useToast();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const agree = useSetAiConsent();
  const copy = AI_CONSENT_COPY;
  // Under 18s send less about their body, so the list waits for the profile and never switches while it is read. If
  // the profile cannot load, the adult list shows, which says more. Agree waits for the list.
  const profile = useProfile();
  const ageKnown = !profile.isPending;
  const age = ageOn(profile.data?.date_of_birth ?? null, Date.now());

  const yes = () => agree.mutate(true, {
    onSuccess: () => (next ? router.replace(next as never) : router.back()),
    onError: () => toast(t("errors:coach.notSaved"), "error"),
  });

  return (
    <SheetScreen
      title={copy.title}
      footer={
        <View style={{ gap: space.sm }}>
          <Button label={copy.agree} onPress={yes} loading={agree.isPending} disabled={!ageKnown} />
          <Button label={copy.notNow} variant="ghost" onPress={() => router.back()} />
        </View>
      }
    >
      <Text>{copy.intro}</Text>
      <View style={{ gap: space.sm }}>
        <SectionLabel>{copy.shared}</SectionLabel>
        {ageKnown ? (
          copy.sharedList(age).map((line) => <Line key={line} icon={<Check size={18} color={c.accentText} />} text={line} />)
        ) : (
          // Roughly the list's height, so the rest of the screen does not jump when it arrives.
          <View style={{ minHeight: 160, alignItems: "center", justifyContent: "center" }} accessible accessibilityRole="progressbar" accessibilityLabel={copy.loading}>
            <ActivityIndicator color={c.accentText} />
          </View>
        )}
      </View>
      <View style={{ gap: space.sm }}>
        <SectionLabel>{copy.never}</SectionLabel>
        {copy.neverList.map((line) => <Line key={line} icon={<X size={18} color={c.textMuted} />} text={line} />)}
      </View>
      <Text tone="muted">{copy.why}</Text>
      <Text tone="muted">{copy.openai}</Text>
      <Text tone="muted">{copy.change}</Text>
    </SheetScreen>
  );
}

function Line({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }} accessible accessibilityLabel={text}>
      <View style={{ paddingTop: 2 }}>{icon}</View>
      <Text style={{ flex: 1 }}>{text}</Text>
    </View>
  );
}
