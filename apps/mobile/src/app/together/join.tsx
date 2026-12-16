// Join a training-together session: scan the host's QR code with the camera (expo-camera, as the can scanner), or type
// the 6-character code. Then pick your own activity.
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
      onError: () => toast("Couldn’t join. Check your connection.", "error"),
    });

  return (
    <SheetScreen title="Join a session" footer={<Button label="Join" onPress={go} disabled={!ready} loading={join.isPending} />}>
      {scanning ? (
        permission?.granted ? (
          <View style={{ height: 260, borderRadius: radius.inner, overflow: "hidden" }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={onScanned} accessibilityLabel="Camera. Point it at your friend’s QR code." />
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            <Text tone="muted">Scan your friend’s QR code with the camera, or type their code below.</Text>
            <Button label="Scan QR code" variant="secondary" onPress={() => void requestPermission()} />
          </View>
        )
      ) : null}
      <TextField label="Code" value={code} onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH))} autoCapitalize="characters" autoCorrect={false} placeholder="ABC234" />
      <ActivityPicker value={activity} onChange={setActivity} />
    </SheetScreen>
  );
}
