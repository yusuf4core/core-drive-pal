// There is no separate Settings screen: every setting is on Profile. Old links to /settings land there.
import { Redirect } from "expo-router";

export default function SettingsRedirect() {
  return <Redirect href="/profile" />;
}
