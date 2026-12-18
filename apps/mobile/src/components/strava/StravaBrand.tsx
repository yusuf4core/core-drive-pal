// Strava's official button and logo, unmodified (assets/strava, README there). Its brand guidelines: the Connect button
// is 48 pt tall and opens Strava's own sign-in page; Powered by Strava sits apart from the 4Core name and is never more
// prominent than it. Orange on light backgrounds; the white versions on dark.
import { t } from "@/lib/i18n";
import { Image } from "expo-image";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useScheme } from "@/ui/theme";

const BUTTON = { orange: require("../../../assets/strava/btn_strava_connect_with_orange_x2.svg"), white: require("../../../assets/strava/btn_strava_connect_with_white_x2.svg") };
const LOGO = { orange: require("../../../assets/strava/api_logo_pwrdBy_strava_horiz_orange.svg"), white: require("../../../assets/strava/api_logo_pwrdBy_strava_horiz_white.svg") };
/** Strava's button height. Its artwork is 474 x 96 at 2x. */
const BUTTON_HEIGHT = 48;
const BUTTON_WIDTH = (BUTTON_HEIGHT * 474) / 96;
/** The logo's artwork is 365 x 37. 14 pt tall keeps it below the size of the text around it. */
const LOGO_HEIGHT = 14;
const LOGO_WIDTH = (LOGO_HEIGHT * 365) / 37;

/** The official Connect with Strava button. Orange on light, white on dark. */
export function ConnectWithStrava({ onPress, disabled = false, style }: { onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const dark = useScheme() === "dark";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("screens:strava.stravaBrand.connectWithStrava")}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ alignSelf: "flex-start", opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}
    >
      <Image source={dark ? BUTTON.white : BUTTON.orange} style={{ width: BUTTON_WIDTH, height: BUTTON_HEIGHT }} contentFit="contain" />
    </Pressable>
  );
}

/** The official Powered by Strava logo, shown wherever Strava data is. */
export function PoweredByStrava({ style }: { style?: StyleProp<ViewStyle> }) {
  const dark = useScheme() === "dark";
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t("screens:strava.stravaBrand.poweredByStrava")} style={style}>
      <Image source={dark ? LOGO.white : LOGO.orange} style={{ width: LOGO_WIDTH, height: LOGO_HEIGHT }} contentFit="contain" />
    </View>
  );
}
