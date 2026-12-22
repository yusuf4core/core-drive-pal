// Report a bug or send an idea: what happened, an optional screenshot, and the app version, phone and screen attached
// automatically. Saved to the member's account, then emailed to support.
import { t } from "@/lib/i18n";
import { memberMessage, sendReport } from "@4core/api";
import { contextLine, REPORT_BODY_MAX, REPORT_COPY, reportBodyError, type ReportKind } from "@4core/core/bug-report";
import { randomUUID } from "expo-crypto";
import { File } from "expo-file-system";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { haptic } from "@/lib/haptics";
import { reportContext } from "@/lib/support";
import { db } from "@/lib/supabase";
import { Button, Chip, SegmentedControl, Text, TextField, radius, space, useColours, useToast } from "@/ui";

/** No wider than 1280 px, saved as a plain JPEG: what the screen showed, nothing about the phone. */
async function readyShot(uri: string): Promise<ArrayBuffer> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const sized = scale < 1 ? await ImageManipulator.manipulate(image).resize({ width: Math.round(image.width * scale) }).renderAsync() : image;
  const saved = await sized.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  const file = new File(saved.uri);
  const bytes = await file.arrayBuffer();
  file.delete();
  return bytes;
}

export default function ReportSheet() {
  const c = useColours();
  const toast = useToast();
  // From shake to report: the screen the member was on, captured by the app before the sheet opened.
  const params = useLocalSearchParams<{ kind?: string; shot?: string }>();
  const [kind, setKind] = useState<ReportKind>(params.kind === "idea" ? "idea" : "bug");
  const [body, setBody] = useState("");
  const [shot, setShot] = useState<string | null>(params.shot ?? null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const context = useMemo(reportContext, []);
  const copy = REPORT_COPY[kind];
  const error = tried ? reportBodyError(body) : null;

  // The system photo picker: the member sees their library, the app gets only the photo they pick. No permission.
  const choose = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9, exif: false });
    if (!picked.canceled && picked.assets[0]) setShot(picked.assets[0].uri);
  };

  const send = async () => {
    setTried(true);
    if (reportBodyError(body)) return;
    setBusy(true);
    try {
      await sendReport(db, { id: randomUUID(), kind, body, screenshot: shot ? await readyShot(shot) : null, ...context });
      haptic.success();
      toast(copy.sent);
      router.back();
    } catch (e) {
      toast(memberMessage(e, t("errors:settings.report.thatDidnTSendTry")), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetScreen title={copy.title} footer={<Button label={busy ? t("screens:settings.report.sending") : copy.button} loading={busy} onPress={() => void send()} />}>
      <SegmentedControl role="choice" options={[{ value: "bug", label: t("screens:settings.report.aBug") }, { value: "idea", label: t("screens:settings.report.anIdea") }]} value={kind} onChange={(k) => setKind(k as ReportKind)} />
      <TextField label={copy.label} value={body} onChangeText={setBody} placeholder={copy.placeholder} multiline maxLength={REPORT_BODY_MAX} error={error} autoFocus />
      <View style={{ gap: space.sm }}>
        <Text variant="label" tone="muted">{t("screens:settings.report.screenshotOptional")}</Text>
        {shot ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <Image source={{ uri: shot }} style={{ width: 72, height: 128, borderRadius: radius.inner, backgroundColor: c.surface2 }} contentFit="cover" accessibilityLabel={t("screens:settings.report.theScreenshotToSend")} />
            <Pressable onPress={() => setShot(null)} accessibilityRole="button" accessibilityLabel={t("screens:settings.report.removeTheScreenshot")} hitSlop={8}>
              <Text tone="accent">{t("screens:settings.report.remove")}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Chip label={t("screens:settings.report.chooseAPhoto")} onPress={() => void choose()} />
          </View>
        )}
      </View>
      <View accessible accessibilityLabel={t("screens:settings.report.sentWithIt", { contextLine: contextLine(context) })} style={{ gap: 2 }}>
        <Text variant="caption" tone="muted">{t("screens:settings.report.sentWithIt2")}</Text>
        <Text variant="caption" tone="muted">{contextLine(context)}</Text>
      </View>
    </SheetScreen>
  );
}
