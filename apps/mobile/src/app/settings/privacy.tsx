import { exportFileName, exportSummary } from "@4core/core/account";
import { localDateKey } from "@4core/core/data";
import { exportMyData, getConsents, setConsent } from "@4core/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { File, Paths } from "expo-file-system";
import { router } from "expo-router";
import * as Sharing from "expo-sharing";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking } from "react-native";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

const PRIVACY_URL = "https://app.4corefuel.com/privacy";

/** Writes the export to a file and opens the share sheet, so it can go to Files, email or another app. */
async function shareExport(): Promise<string> {
  const data = await exportMyData(db);
  const file = new File(Paths.cache, exportFileName(localDateKey()));
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(data, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: "Your 4Core data" });
  return exportSummary(data);
}

export default function PrivacyScreen() {
  const c = useColours();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const uid = useAuth().session?.user.id ?? "-";
  const qc = useQueryClient();
  const consentsKey = ["consents", uid];
  const consents = useQuery({ queryKey: consentsKey, queryFn: () => getConsents(db) }).data;
  const marketing = useMutation({
    mutationFn: (granted: boolean) => setConsent(db, "marketing", granted),
    onSuccess: () => qc.invalidateQueries({ queryKey: consentsKey }),
    onError: () => toast("That didn’t save. Check your connection and try again.", "error"),
  });

  const withdrawHealth = () =>
    Alert.alert(
      "Withdraw health data consent?",
      "4Core can’t track food, body or training without it. To withdraw it, delete your account, and your data is deleted with it.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Go to Account", onPress: () => router.push("/settings/account") },
      ],
    );

  const exportData = async () => {
    setBusy(true);
    try {
      const summary = await shareExport();
      haptic.success();
      setLast(summary);
    } catch (error) {
      toast(error instanceof Error ? error.message : "That didn’t work. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title="Privacy" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Your data">
        <ListRow label="Export my data" detail={busy ? "Getting your data" : last ? `Last export: ${last}` : "A file with everything in your account"} onPress={busy ? undefined : exportData} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        The file is JSON, which most apps and spreadsheets can open. Links to your photos in it work for one hour.
      </Text>
      {consents ? (
        <ListGroup title="Your consent">
          {consents.health_data !== undefined ? <ListRow label="Health data" detail="Given at sign-up. Needed for 4Core to work." onPress={withdrawHealth} /> : null}
          {consents.marketing !== undefined ? (
            <ListRow
              label="News and offers"
              detail="By email, now and then"
              toggle={{ value: marketing.isPending ? (marketing.variables ?? false) : consents.marketing, onChange: (v: boolean) => marketing.mutate(v) }}
            />
          ) : null}
        </ListGroup>
      ) : null}
      <ListGroup>
        <ListRow label="Privacy policy" detail="What we collect and why" onPress={() => void Linking.openURL(PRIVACY_URL)} />
      </ListGroup>
    </Screen>
  );
}
