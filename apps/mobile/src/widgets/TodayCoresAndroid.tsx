// The Android home-screen widgets: today's 4 Cores and the streak, drawn by Glance through expo-widgets. Android does
// not tell a widget its size, so there are two: TodayCores (4 x 2) and TodayCoresSmall (2 x 2). Same rules as the
// iPhone widget (TodayCores.tsx): only the Cores and the streak, a tap opens Today, colours come in through props.
// Android cannot clear the Cores at midnight, so the 4 x 2 is titled with the day the figures are for, not “Today”.
// The 2 x 2 has the short weekday beside the streak for the same reason. TalkBack reads the text: each Core's name
// beside its percentage, and the streak.
import { Box, CircularProgressIndicator, Column, Row, Text } from "@expo/ui/jetpack-compose";
import { background, cornerRadius, fillMaxSize, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import type { HomeWidgetCore } from "@4core/core/home-widget";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { TodayCoresProps } from "./TodayCores";

const TodayCoresAndroid = (props: TodayCoresProps, env: WidgetEnvironment) => {
  "widget";
  const c = env.colorScheme === "dark" ? props.colours.dark : props.colours.light;
  // expo-widgets turns this into a tap that opens the link; @expo/ui has no helper for it on Android yet.
  const open = { $type: "openURL", url: props.url };
  const ring = (core: HomeWidgetCore) => (
    <Box contentAlignment="center" modifiers={[size(48, 48)]}>
      <CircularProgressIndicator progress={core.pct / 100} color={c.core[core.id]} trackColor={c.track[core.id]} modifiers={[size(48, 48)]} />
      <Text color={c.text} maxLines={1} style={{ fontSize: 13, fontWeight: "bold" }}>{core.text}</Text>
    </Box>
  );
  if (!props.signedIn) {
    return (
      <Column modifiers={[fillMaxSize(), background(c.bg), cornerRadius(20), paddingAll(14), open]}>
        <Text color={c.text} style={{ fontSize: 15, fontWeight: "bold" }}>{props.title}</Text>
        <Text color={c.muted} style={{ fontSize: 13 }}>{props.message}</Text>
      </Column>
    );
  }
  return (
    <Column verticalAlignment="center" modifiers={[fillMaxSize(), background(c.bg), cornerRadius(20), paddingAll(12), open]}>
      <Row verticalAlignment="center">
        <Text color={c.text} style={{ fontSize: 15, fontWeight: "bold" }}>{`${props.dayTitle}   `}</Text>
        <Text color={props.streakDays > 0 ? c.streakText : c.muted} maxLines={1} style={{ fontSize: 13, fontWeight: "bold" }}>{props.streakLine}</Text>
      </Row>
      <Row verticalAlignment="top" modifiers={[paddingAll(2)]}>
        {props.cores.map((core) => (
          <Column key={core.id} horizontalAlignment="center" modifiers={[width(64), paddingAll(2)]}>
            {ring(core)}
            <Text color={c.muted} maxLines={1} style={{ fontSize: 12 }}>{core.label}</Text>
          </Column>
        ))}
      </Row>
    </Column>
  );
};

const TodayCoresSmallAndroid = (props: TodayCoresProps, env: WidgetEnvironment) => {
  "widget";
  const c = env.colorScheme === "dark" ? props.colours.dark : props.colours.light;
  const open = { $type: "openURL", url: props.url };
  // One row per Core: a small ring, the number in a fixed column, then the full name, which takes what is left and is
  // the part cut short on a narrow phone, never the number. Colour alone never tells the Cores apart, and four big
  // rings would leave room only for letters. 14 + 46 + about 74 dp for “Performance”, inside the 150 dp minimum.
  const row = (core: HomeWidgetCore) => (
    <Row verticalAlignment="center" modifiers={[paddingAll(1)]}>
      <CircularProgressIndicator progress={core.pct / 100} color={c.core[core.id]} trackColor={c.track[core.id]} modifiers={[size(14, 14)]} />
      <Text color={c.text} maxLines={1} modifiers={[width(46), paddingAll(3)]} style={{ fontSize: 15, fontWeight: "bold" }}>{core.text}</Text>
      <Text color={c.text} maxLines={1} style={{ fontSize: 12 }}>{core.label}</Text>
    </Row>
  );
  if (!props.signedIn) {
    return (
      <Column modifiers={[fillMaxSize(), background(c.bg), cornerRadius(20), paddingAll(12), open]}>
        <Text color={c.text} style={{ fontSize: 14, fontWeight: "bold" }}>{props.title}</Text>
        <Text color={c.muted} style={{ fontSize: 12 }}>{props.message}</Text>
      </Column>
    );
  }
  return (
    <Column verticalAlignment="center" modifiers={[fillMaxSize(), background(c.bg), cornerRadius(20), paddingAll(8), open]}>
      {props.cores.map((core) => (
        <Box key={core.id}>{row(core)}</Box>
      ))}
      <Row verticalAlignment="center" modifiers={[paddingAll(2)]}>
        <Text color={c.muted} maxLines={1} style={{ fontSize: 12, fontWeight: "bold" }}>{`${props.dayShort}  `}</Text>
        <Text color={props.streakDays > 0 ? c.streakText : c.muted} maxLines={1} style={{ fontSize: 12, fontWeight: "bold" }}>{props.streakLine}</Text>
      </Row>
    </Column>
  );
};

export const TodayCores = createWidget("TodayCores", TodayCoresAndroid);
export const TodayCoresSmall = createWidget("TodayCoresSmall", TodayCoresSmallAndroid);
