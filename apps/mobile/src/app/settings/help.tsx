// Help and feedback: report a bug, send an idea, contact support, the FAQ and rating 4Core.
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Linking } from "react-native";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { rateApp } from "@/lib/rate";
import { HELP_URL, SUPPORT_EMAIL, appVersion } from "@/lib/support";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

export default function HelpScreen() {
  const c = useColours();
  const toast = useToast();
  const prefs = usePrefs();
  const mail = () => {
    const subject = encodeURIComponent(`4Core ${appVersion() ?? ""} help`.replace("  ", " "));
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}`).catch(() => toast(`Email us at ${SUPPORT_EMAIL}`));
  };
  return (
    <Screen header={<Header title="Help and feedback" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow label="Report a bug" detail="Tell us what went wrong" onPress={() => router.push({ pathname: "/settings/report", params: { kind: "bug" } })} />
        <ListRow label="Send feedback or an idea" onPress={() => router.push({ pathname: "/settings/report", params: { kind: "idea" } })} />
        <ListRow label="Shake to report a bug" detail="Shake the phone on any screen" toggle={{ value: prefs.shakeToReport, onChange: (v) => setPrefs({ shakeToReport: v }) }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Never during a run or a live workout.</Text>
      <ListGroup>
        <ListRow label="Help" detail="Answers to common questions" onPress={() => void Linking.openURL(HELP_URL)} />
        <ListRow label="Contact support" detail={SUPPORT_EMAIL} onPress={mail} accessibilityHint="Opens an email to the 4Core team" />
      </ListGroup>
      <ListGroup>
        <ListRow label="Rate 4Core" detail="It helps other people find us" onPress={() => void rateApp()} />
      </ListGroup>
    </Screen>
  );
}
