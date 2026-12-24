// Hands a web address to the system share sheet, which has Copy on both platforms. React Native's own Share, so no
// new native module: a one-tap Copy link (expo-clipboard) waits for the next build.
import { Platform, Share } from "react-native";

export async function shareAddress(url: string): Promise<void> {
  // iOS takes the address as a link (Copy, Messages, AirDrop); Android as text.
  await Share.share(Platform.OS === "ios" ? { url } : { message: url });
}
