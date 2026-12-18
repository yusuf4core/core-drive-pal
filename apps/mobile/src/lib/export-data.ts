import { t } from "@/lib/i18n";
import { exportMyData } from "@4core/api";
import { exportFileName, exportSummary } from "@4core/core/account";
import { localDateKey } from "@4core/core/data";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { db } from "./supabase";

/** Writes the export to a file and opens the share sheet, so it can go to Files, email or another app. */
export async function shareExport(): Promise<string> {
  const data = await exportMyData(db);
  const file = new File(Paths.cache, exportFileName(localDateKey()));
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(data, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: t("screens:lib.exportData.your4coreData") });
  return exportSummary(data);
}
