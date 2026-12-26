// Opens the drink's website (FUEL_SITE_URL) in the system browser, as the app's other outside links open. If the phone
// cannot open it (no browser enabled), the member is told where to go, as Help does when it cannot open an email:
// a plain toast with the address, here the link's own words, “Visit 4corefuel.com”.
import { fuelCardCopy, FUEL_SITE_URL } from "@4core/core/fuel-waitlist";
import { Linking } from "react-native";

export function openFuelSite(toast: (message: string) => void): Promise<void> {
  return Linking.openURL(FUEL_SITE_URL).then(
    () => undefined,
    () => toast(fuelCardCopy({ joined: false, email: "" }).link),
  );
}
