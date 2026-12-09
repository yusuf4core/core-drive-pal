import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from "@expo-google-fonts/geist";
import { Saira_600SemiBold, Saira_700Bold } from "@expo-google-fonts/saira";
import { useFonts } from "expo-font";

export function useAppFonts() {
  const [loaded, error] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Saira_600SemiBold, Saira_700Bold });
  // On error, carry on with system fonts rather than hold the splash screen forever.
  return loaded || error !== null;
}
