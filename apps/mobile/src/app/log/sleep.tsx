import { t } from "@/lib/i18n";
import { formatSleep } from "@4core/core/cores";
import { router } from "expo-router";
import { Minus, Plus } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useFuelActions, useSleep } from "@/data/fuel";
import { haptic } from "@/lib/haptics";
import { Button, Chip, IconButton, space, Text, useColours, useToast } from "@/ui";

const QUALITY = ["poor", "fair", "ok", "good", "great"] as const;

/** Last night's sleep. It fills the Recovery core. */
export default function SleepSheet() {
  const c = useColours();
  const toast = useToast();
  const actions = useFuelActions();
  const sleep = useSleep();
  const [minutes, setMinutes] = useState(sleep.data?.duration_min ?? 450);
  const [quality, setQuality] = useState<number | null>(sleep.data?.quality ?? null);
  const step = (d: number) => {
    haptic.selection();
    setMinutes((m) => Math.max(0, Math.min(16 * 60, m + d)));
  };
  return (
    <SheetScreen
      title={t("screens:log.sleep.logSleep")}
      subtitle={t("screens:log.sleep.lastNightItFillsYour")}
      footer={<Button label={t("screens:log.sleep.saveSleep")} onPress={() => { actions.saveSleep(minutes, quality); toast(t("screens:log.sleep.sleepSaved")); router.back(); }} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xl }}>
        <IconButton icon={<Minus size={22} color={c.text} />} label={t("screens:log.sleep.n15MinutesLess")} onPress={() => step(-15)} />
        <Text variant="display" accessibilityLiveRegion="polite" style={{ minWidth: 140, textAlign: "center" }}>{formatSleep(minutes / 60)}</Text>
        <IconButton icon={<Plus size={22} color={c.text} />} label={t("screens:log.sleep.n15MinutesMore")} onPress={() => step(15)} />
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="label">{t("screens:log.sleep.howDidYouSleep")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {QUALITY.map((q, i) => <Chip key={q} label={t(`screens:log.sleep.quality.${q}`)} selected={quality === i + 1} onPress={() => { haptic.selection(); setQuality(quality === i + 1 ? null : i + 1); }} />)}
        </View>
      </View>
    </SheetScreen>
  );
}
