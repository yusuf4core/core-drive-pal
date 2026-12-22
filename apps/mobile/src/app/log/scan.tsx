import { t as tx } from "@/lib/i18n";
import { catalogueByBarcode, lookupOffBarcode, savedFoodByBarcode } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { DEMO_BARCODE, UK_FOODS, type FoodItem } from "@4core/core/foods";
import { BARCODE_LOOKUP_ORDER, draftFromFood, isValidBarcode, manualFood, normaliseBarcode, type FoodOrigin } from "@4core/core/fuel";
import type { MealType } from "@4core/core/log";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { Camera } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Linking, TextInput, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useFuelActions } from "@/data/fuel";
import { haptic } from "@/lib/haptics";
import { openConfirm } from "@/lib/log-draft";
import { db } from "@/lib/supabase";
import { useFormat } from "@/lib/units";
import { kjToKcal } from "@4core/core/units";
import { Button, firstError, fonts, immersive, radius, space, useColours, Text, TextField } from "@/ui";
import { trackPrompt } from "@/lib/analytics";

type Found = { food: FoodItem; shared: boolean };
type Phase = { k: "aim" } | { k: "looking"; code: string } | { k: "missing"; code: string; offline: boolean };

// One lookup per origin. Our foods fall back to the foods bundled with the app when the catalogue has no match.
const LOOKUPS: Record<FoodOrigin, (code: string) => Promise<FoodItem | null>> = {
  own: (code) => savedFoodByBarcode(db, code),
  "4core": async (code) => (await catalogueByBarcode(db, code)) ?? UK_FOODS.find((f) => f.barcode === code) ?? null,
  off: (code) => lookupOffBarcode(code),
};

/** Looks a barcode up in BARCODE_LOOKUP_ORDER: the member’s own food, then ours, then Open Food Facts. Free, always. */
async function lookup(code: string): Promise<{ found: Found | null; offline: boolean }> {
  let offline = false;
  for (const origin of BARCODE_LOOKUP_ORDER) {
    try {
      const food = await LOOKUPS[origin](code);
      if (food) return { found: { food, shared: origin !== "own" }, offline };
    } catch {
      offline = true;
      // Offline, our bundled foods still answer.
      const bundled = origin === "4core" ? UK_FOODS.find((f) => f.barcode === code) : undefined;
      if (bundled) return { found: { food: bundled, shared: true }, offline };
    }
  }
  return { found: null, offline };
}

export default function ScanScreen() {
  const c = useColours();
  const { meal = "snacks" } = useLocalSearchParams<{ meal?: MealType }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ k: "aim" });
  const busy = useRef(false);

  // Coming back from the confirm sheet starts a fresh scan.
  useFocusEffect(useCallback(() => {
    busy.current = false;
    setPhase({ k: "aim" });
  }, []));

  const run = async (raw: string) => {
    const code = normaliseBarcode(raw);
    if (!code || busy.current) return;
    busy.current = true;
    haptic.tap();
    setPhase({ k: "looking", code });
    const { found, offline } = await lookup(code);
    if (found) {
      haptic.success();
      openConfirm({ drafts: [draftFromFood(found.food, "barcode", { shared: found.shared })], meal, date: localDateKey() });
    } else {
      haptic.warning();
      setPhase({ k: "missing", code, offline });
    }
  };

  const onScanned = (r: BarcodeScanningResult) => {
    if (isValidBarcode(r.data)) void run(r.data);
  };

  if (phase.k === "missing") return <ManualEntry code={phase.code} offline={phase.offline} meal={meal} onBack={() => { busy.current = false; setPhase({ k: "aim" }); }} />;

  return (
    <SheetScreen title={tx("screens:log.scan.scanBarcode")} subtitle={tx("screens:log.scan.foodScansAreFreeAnd")}>
      <View style={{ aspectRatio: 4 / 3, borderRadius: radius.card, overflow: "hidden", backgroundColor: immersive.camera, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xl }}>
        {phase.k === "looking" ? (
          <>
            <ActivityIndicator color={immersive.text} />
            <Text style={{ color: immersive.text, fontVariant: ["tabular-nums"] }}>{tx("screens:log.scan.lookingUp", { code: phase.code })}</Text>
          </>
        ) : permission?.granted ? (
          <>
            <CameraView style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"] }} onBarcodeScanned={onScanned} accessibilityLabel={tx("screens:log.scan.cameraPointItAtA")} />
            <View pointerEvents="none" style={{ width: "80%", height: "45%", borderWidth: 2, borderColor: immersive.frame, borderRadius: radius.inner }} />
          </>
        ) : permission && !permission.canAskAgain ? (
          <>
            <Text align="center" style={{ color: immersive.text }}>{tx("screens:log.scan.theCameraIsOffFor")}</Text>
            <Button label={tx("screens:log.scan.openSettings")} variant="secondary" onPress={() => void Linking.openSettings()} />
          </>
        ) : (
          <>
            <Camera size={32} color={immersive.text} />
            <Text align="center" style={{ color: immersive.text }}>{tx("screens:log.scan.n4coreUsesTheCameraOnly")}</Text>
            <Button label={tx("screens:log.scan.allowCamera")} onPress={() => void requestPermission().then((p) => trackPrompt("camera", p.granted))} disabled={!permission} />
          </>
        )}
      </View>
      <Text tone="muted" align="center">{tx("screens:log.scan.pointAtTheBarcodeOn")}</Text>
      {__DEV__ ? <DevBarcode onLookup={run} /> : null}
    </SheetScreen>
  );
}

/** Development builds only: the simulator has no camera, so a barcode can be typed. */
function DevBarcode({ onLookup }: { onLookup: (code: string) => void }) {
  const c = useColours();
  const [code, setCode] = useState("");
  // A tap can land before React re-renders with the last keystroke, so the button reads the newest text.
  const latest = useRef("");
  const change = (t: string) => {
    latest.current = normaliseBarcode(t);
    setCode(latest.current);
  };
  return (
    <View style={{ gap: space.sm, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong, borderRadius: radius.inner, padding: space.md }}>
      <SectionLabel>{tx("screens:log.scan.developmentEnterBarcode")}</SectionLabel>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <TextInput accessibilityLabel={tx("screens:log.scan.barcode")} value={code} onChangeText={change} keyboardType="number-pad" returnKeyType="done" placeholder={DEMO_BARCODE} placeholderTextColor={c.textMuted} style={{ flex: 1, minHeight: 48, borderRadius: radius.inner, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.inputBg, color: c.text, paddingHorizontal: space.md, fontFamily: fonts.body, fontSize: 16 }} />
        <Button label={tx("screens:log.scan.lookUp")} variant="secondary" onPress={() => onLookup(latest.current || DEMO_BARCODE)} />
      </View>
    </View>
  );
}

function ManualEntry({ code, offline, meal, onBack }: { code: string; offline: boolean; meal: MealType; onBack: () => void }) {
  const actions = useFuelActions();
  const [form, setForm] = useState({ name: "", brand: "", servingGrams: "", kcal: "", protein: "", carbs: "", fat: "" });
  // The submit count: 0 until the first try, then raised on each, so the same error is said again.
  const [tried, setTried] = useState(0);
  const [energyTried, setEnergyTried] = useState(false);
  const set = (k: keyof typeof form) => (t: string) => setForm((f) => ({ ...f, [k]: t }));
  const fmt = useFormat();
  const kcal = fmt.units.energy === "kj" && form.kcal.trim() && Number.isFinite(Number(form.kcal)) ? String(Math.round(kjToKcal(Number(form.kcal)))) : form.kcal;
  const food = manualFood({ barcode: code, ...form, kcal });
  const nameError = tried && !form.name.trim() ? tx("screens:log.scan.addAName") : null;
  // Shown only if energy was the problem on the last Save, so typing a name never makes it appear (and be said) here.
  const energyError = energyTried && !food ? (fmt.units.energy === "kj" ? tx("screens:log.scan.enter4To20900") : tx("screens:log.scan.enter1To5000Kcal")) : null;
  // Name first, then energy: only the first error is said on Save.
  const first = firstError([nameError, energyError]);
  const save = () => {
    setTried((n) => n + 1);
    setEnergyTried(!food && !!form.name.trim());
    if (!food) return;
    const mine = actions.saveOwnFood(food);
    openConfirm({ drafts: [draftFromFood(mine, "barcode", { shared: false })], meal, date: localDateKey() });
  };
  const numeric = { keyboardType: "decimal-pad" as const };
  return (
    <SheetScreen numberPad
      title={tx("screens:log.scan.addThisFood")}
      subtitle={offline ? tx("screens:log.scan.youLookOfflineSoCould", { code }) : tx("screens:log.scan.nothingFoundForAddIt", { code })}
      footer={<Button label={tx("screens:log.scan.saveAndContinue")} onPress={save} />}
    >
      <TextField label={tx("screens:log.scan.name")} value={form.name} onChangeText={set("name")} error={nameError} attempt={tried} quiet={first !== 0} autoFocus />
      <TextField label={tx("screens:log.scan.brandOptional")} value={form.brand} onChangeText={set("brand")} />
      <TextField label={tx("screens:log.scan.servingSizeGOrMl")} value={form.servingGrams} onChangeText={set("servingGrams")} placeholder="100" {...numeric} />
      <TextField label={tx("screens:log.scan.energyPerServing", { energyUnit: fmt.energyUnit })} value={form.kcal} onChangeText={set("kcal")} error={energyError} attempt={tried} quiet={first !== 1} {...numeric} />
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <View style={{ flex: 1 }}><TextField label={tx("screens:log.scan.proteinG")} value={form.protein} onChangeText={set("protein")} placeholder="0" {...numeric} /></View>
        <View style={{ flex: 1 }}><TextField label={tx("screens:log.scan.carbsG")} value={form.carbs} onChangeText={set("carbs")} placeholder="0" {...numeric} /></View>
        <View style={{ flex: 1 }}><TextField label={tx("screens:log.scan.fatG")} value={form.fat} onChangeText={set("fat")} placeholder="0" {...numeric} /></View>
      </View>
      <Button label={tx("screens:log.scan.scanAgain")} variant="ghost" onPress={onBack} />
    </SheetScreen>
  );
}
