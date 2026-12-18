// Join a training-together session: scan the host's QR code with the camera (expo-camera, as the can scanner), or type
// the 6-character code. Then pick your own activity.
import { t as tx } from "@/lib/i18n";
import { CODE_LENGTH, codeFromScan, normaliseCode } from "@4core/core/together";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { ActivityPicker } from "@/components/together/Pieces";
import { useTogetherActions } from "@/data/together";
import { haptic } from "@/lib/haptics";
import { Button, radius, space, Text, TextField, useToast } from "@/ui";
import { trackPrompt } from "@/lib/analytics";

export default function JoinTogether() {
  const params = useLocalSearchParams<{ code?: string }>();
  const toast = useToast();
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState(params.code ? (normaliseCode(params.code) ?? "") : "");
  const [activity, setActivity] = useState("strength");
  const [scanning, setScanning] = useState(!params.code);
  const handled = useRef(false);
  const { join } = useTogetherActions();
  const ready = normaliseCode(code) !== null;

  const onScanned = (r: BarcodeScanningResult) => {
    if (handled.current) return;
    const found = codeFromScan(r.data);
    if (!found) return;
    handled.current = true;
    haptic.success();
    setCode(found);
    setScanning(false);
  };
  const go = () =>
    join.mutate({ code, activity }, {
      onSuccess: (r) => {
        if (!r.ok) return toast(r.reason, "error");
        haptic.success();
        router.replace("/together");
      },
      onError: () => toast(tx("errors:together.join.couldnTJoinCheckYour"), "error"),
    });

  return (
    <SheetScreen title={tx("screens:together.join.joinASession")} footer={<Button label={tx("screens:together.join.join")} onPress={go} disabled={!ready} loading={join.isPending} />}>
      {scanning ? (
        permission?.granted ? (
          <View style={{ height: 260, borderRadius: radius.inner, overflow: "hidden" }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={onScanned} accessibilityLabel={tx("screens:together.join.cameraPointItAtYour")} />
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            <Text tone="muted">{tx("screens:together.join.scanYourFriendSQr")}</Text>
            <Button label={tx("screens:together.join.scanQrCode")} variant="secondary" onPress={() => void requestPermission().then((p) => trackPrompt("camera", p.granted))} />
          </View>
        )
      ) : null}
      <TextField label={tx("screens:together.join.code")} value={code} onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH))} autoCapitalize="characters" autoCorrect={false} placeholder="ABC234" />
      <ActivityPicker value={activity} onChange={setActivity} />
    </SheetScreen>
  );
}
