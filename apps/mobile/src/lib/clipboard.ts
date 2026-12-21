// Copying text. expo-clipboard is a native module: a build made before it was added has no clipboard, so there the
// text goes to the share sheet instead (which has its own Copy). True when it was copied.
import { requireOptionalNativeModule } from "expo";
import { Share } from "react-native";

export async function copyText(text: string): Promise<boolean> {
  if (requireOptionalNativeModule("ExpoClipboard")) {
    const Clipboard = await import("expo-clipboard");
    await Clipboard.setStringAsync(text);
    return true;
  }
  await Share.share({ message: text });
  return false;
}
