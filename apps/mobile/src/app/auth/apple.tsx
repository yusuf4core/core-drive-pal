// Apple's return on Android, should anything ever route here: +native-intent keeps it from the router (routeForAppleReturn
// in core), and the auth session reads the link itself. This screen shows nothing, reads nothing from the link and
// goes straight back to where the member was, so no "unmatched route" screen can appear and no token sits in a param.
import { router } from "expo-router";
import { useEffect } from "react";

export default function AppleReturn() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, []);
  return null;
}
