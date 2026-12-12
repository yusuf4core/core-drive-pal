// Development only: the tab icons (inactive and selected), the + Log button and the four core icons, on light
// and dark, from the same PNGs the tab bar will use. Open fourcore://dev/icons in a development build.
import { Redirect, Stack } from "expo-router";
import { Image, ScrollView, View, type ImageSourcePropType } from "react-native";
import { SvgXml } from "react-native-svg";
import { CoreIcon, LogHex } from "@/components/CoreIcon";
import { CORE_ORDER } from "@/components/CoreRings";
import { paintTabIcon, TAB_ICON_SVGS } from "@/components/tab-icon-svgs";
import { Text } from "@/ui";
import { palette, tabIconColours } from "@/ui/tokens";

type Mode = "light" | "dark";
type TabIcon = { name: string; outline: ImageSourcePropType; selected: Record<Mode, ImageSourcePropType> };

export const TAB_ICONS: TabIcon[] = [
  {
    name: "Today",
    outline: require("../../../assets/icons/png/today.png"),
    selected: { light: require("../../../assets/icons/png/today-selected-light.png"), dark: require("../../../assets/icons/png/today-selected-dark.png") },
  },
  {
    name: "Fuel",
    outline: require("../../../assets/icons/png/fuel.png"),
    selected: { light: require("../../../assets/icons/png/fuel-selected-light.png"), dark: require("../../../assets/icons/png/fuel-selected-dark.png") },
  },
  {
    name: "Train",
    outline: require("../../../assets/icons/png/train.png"),
    selected: { light: require("../../../assets/icons/png/train-selected-light.png"), dark: require("../../../assets/icons/png/train-selected-dark.png") },
  },
  {
    name: "Squad",
    outline: require("../../../assets/icons/png/squad.png"),
    selected: { light: require("../../../assets/icons/png/squad-selected-light.png"), dark: require("../../../assets/icons/png/squad-selected-dark.png") },
  },
];

// Close to the system tab bar's unselected grey in each mode.
const INACTIVE = tabIconColours.inactive;
// The icons' frame is 179.8 x 205.39.
const wide = (h: number) => (h * 179.8) / 205.39;

/** The same icons drawn from their SVGs, sharp at any size. */
function LargeRow({ mode, selected }: { mode: Mode; selected: boolean }) {
  const height = 75;
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
      {TAB_ICONS.map((icon) => {
        const svgs = TAB_ICON_SVGS[icon.name.toLowerCase() as keyof typeof TAB_ICON_SVGS];
        const xml = selected ? paintTabIcon(svgs.selected, { mode }) : paintTabIcon(svgs.outline, { ink: INACTIVE[mode] });
        return <SvgXml key={icon.name} xml={xml} width={wide(height)} height={height} />;
      })}
    </View>
  );
}

function TabRow({ mode, selected, height }: { mode: Mode; selected: boolean; height: number }) {
  const p = palette[mode];
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end" }}>
      {TAB_ICONS.map((icon) => (
        <View key={icon.name} style={{ alignItems: "center", gap: 3, minWidth: 52 }}>
          <Image
            source={selected ? icon.selected[mode] : icon.outline}
            style={{ width: wide(height), height, tintColor: selected ? undefined : INACTIVE[mode] }}
          />
          {height < 40 ? <Text variant="caption" style={{ color: selected ? p.accentText : INACTIVE[mode], fontSize: 10 }}>{icon.name}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function Panel({ mode }: { mode: Mode }) {
  const p = palette[mode];
  const label = (text: string) => <Text variant="caption" style={{ color: p.textMuted }}>{text}</Text>;
  return (
    <View style={{ backgroundColor: p.bg, borderRadius: 20, padding: 14, gap: 12 }}>
      <Text variant="subheading" style={{ color: p.text }}>{mode === "light" ? "Light" : "Dark"}</Text>
      {label("Tab bar, 25 pt: inactive, then selected")}
      <TabRow mode={mode} selected={false} height={25} />
      <TabRow mode={mode} selected height={25} />
      {label("Three times the size")}
      <LargeRow mode={mode} selected={false} />
      <LargeRow mode={mode} selected />
      <View style={{ flexDirection: "row", gap: 20, alignItems: "center" }}>
        <View style={{ gap: 6 }}>
          {label("+ Log")}
          <LogHex size={60} colour={p.accent} lift={mode === "dark" ? { kind: "glow", colour: p.accentText } : { kind: "shadow" }} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          {label("4 Cores")}
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {CORE_ORDER.map(({ key, name }) => (
              <View key={key} style={{ alignItems: "center", gap: 3 }}>
                <CoreIcon core={key} size={40} colour={p.core[key]} />
                <Text variant="caption" style={{ color: p.textMuted, fontSize: 10 }}>{name}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/** + Log on what it floats over: the page, a card, grey and a busy picture. Its glow or shadow must never show an edge. */
function LogGrounds({ mode }: { mode: Mode }) {
  const p = palette[mode];
  const button = <LogHex size={60} colour={p.accent} lift={mode === "dark" ? { kind: "glow", colour: p.accentText } : { kind: "shadow" }} />;
  return (
    <View style={{ flexDirection: "row", borderRadius: 20, overflow: "hidden" }}>
      {[tabIconColours.grounds.plain, tabIconColours.grounds.grey, p.bg].map((ground) => <View key={ground} style={{ flex: 1, height: 130, backgroundColor: ground, alignItems: "center", justifyContent: "center" }}>{button}</View>)}
      <View style={{ flex: 1, height: 130, alignItems: "center", justifyContent: "center" }}>
        <Image source={require("../../../assets/images/icon.png")} resizeMode="cover" style={{ position: "absolute", width: 260, height: 260, opacity: 0.8 }} />
        {button}
      </View>
    </View>
  );
}

export default function IconPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <ScrollView contentContainerStyle={{ padding: 12, paddingTop: 64, paddingBottom: 40, gap: 12 }} style={{ backgroundColor: tabIconColours.grounds.page }}>
      <Stack.Screen options={{ headerShown: false }} />
      <Panel mode="light" />
      <Panel mode="dark" />
      <LogGrounds mode="light" />
      <LogGrounds mode="dark" />
    </ScrollView>
  );
}
