import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Geist_800ExtraBold } from "@expo-google-fonts/geist";
import { Saira_600SemiBold, Saira_700Bold, Saira_800ExtraBold } from "@expo-google-fonts/saira";
import { useFonts } from "expo-font";

// The 800 weights are only for the phone's Bold Text setting: Text steps every weight up once.
export function useAppFonts() {
  const [loaded, error] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Geist_800ExtraBold, Saira_600SemiBold, Saira_700Bold, Saira_800ExtraBold });
  // On error, carry on with system fonts rather than hold the splash screen forever.
  return loaded || error !== null;
}
