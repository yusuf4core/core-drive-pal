// The Android home-screen widgets: today's 4 Cores and the streak, drawn by Glance through expo-widgets. Android does
// not tell a widget its size, so there are two: TodayCores (4 x 2) and TodayCoresSmall (2 x 2). Same rules as the
// iPhone widget (TodayCores.tsx): only the Cores and the streak, a tap opens Today, colours come in through props.
// Titled “Today”, as on iPhone: each drawing compares the day the figures are for with the phone's date and, on a later
// day, shows the Cores at 0 (homeWidgetForDay in core, written out here because a widget function can use nothing but
// its props). Android draws it again at midnight, after a light or dark switch and on a time or time zone change
// without the app (modules/widget-refresh). TalkBack reads the text: each Core's name beside its percentage, and the
// streak.
import { Box, CircularProgressIndicator, Column, Row, Text } from "@expo/ui/jetpack-compose";
import { background, cornerRadius, fillMaxSize, padding, paddingAll, size, wrapContentWidth } from "@expo/ui/jetpack-compose/modifiers";
import type { HomeWidgetCore } from "@4core/core/home-widget";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { TodayCoresProps } from "./TodayCores";

const TodayCoresAndroid = (props: TodayCoresProps, env: WidgetEnvironment) => {
  "widget";
  const c = env.colorScheme === "dark" ? props.colours.dark : props.colours.light;
  // expo-widgets turns this into a tap that opens the link; @expo/ui has no helper for it on Android yet.
  const open = { $type: "openURL", url: props.url };
  // The phone's date, written as props.day is (“2026-12-22”).
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const cores = props.day === today ? props.cores : props.newDayCores;
  // Glance draws the ring at its own size whatever size() asks for, from the top start of the space it is given, so the
  // ring gets no size and the number goes under it, not inside it.
  const ring = (core: HomeWidgetCore) => (
    <CircularProgressIndicator progress={core.pct / 100} color={c.core[core.id]} trackColor={c.track[core.id]} />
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
    <Column verticalAlignment="center" horizontalAlignment="center" modifiers={[fillMaxSize(), background(c.bg), cornerRadius(20), paddingAll(8), open]}>
      <Row verticalAlignment="center">
        <Text color={c.text} style={{ fontSize: 15, fontWeight: "bold" }}>{`${props.title}   `}</Text>
        <Text color={props.streakDays > 0 ? c.streakText : c.muted} maxLines={1} style={{ fontSize: 13, fontWeight: "bold" }}>{props.streakLine}</Text>
      </Row>
      {/* Each column is as wide as its own name or ring, so a name is never cut to fit a width guessed for it, and
          the columns grow with the phone's font size. Glance through expo-widgets has no weight to share the width
          evenly, so the group is centred instead. */}
      <Row verticalAlignment="top" modifiers={[paddingAll(2)]}>
        {cores.map((core) => (
          <Column key={core.id} horizontalAlignment="center" modifiers={[wrapContentWidth(), padding(5, 1, 5, 1)]}>
            {ring(core)}
            <Text color={c.text} maxLines={1} modifiers={[padding(0, 2, 0, 0)]} style={{ fontSize: 14, fontWeight: "bold" }}>{core.text}</Text>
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
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const cores = props.day === today ? props.cores : props.newDayCores;
  // One row per Core: a dot in the Core's colour, the number, then the full name. Glance will not draw a ring smaller
  // than its own size (it cuts it to a quarter), so the dot stands in for it. The number takes its own width, which grows with
  // the phone's font size, so it is never cut; the name takes what is left and is the part cut short on a narrow
  // phone or at a large font. Colour alone never tells the Cores apart, and four big rings would leave room only for
  // letters.
  const row = (core: HomeWidgetCore) => (
    <Row verticalAlignment="center" modifiers={[padding(0, 1, 0, 1)]}>
      <Box modifiers={[size(10, 10), background(c.core[core.id]), cornerRadius(5)]}>{null}</Box>
      <Text color={c.text} maxLines={1} modifiers={[wrapContentWidth(), padding(5, 0, 5, 0)]} style={{ fontSize: 15, fontWeight: "bold" }}>{core.text}</Text>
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
    <Column verticalAlignment="center" modifiers={[fillMaxSize(), background(c.bg), cornerRadius(20), paddingAll(5), open]}>
      {cores.map((core) => (
        <Box key={core.id}>{row(core)}</Box>
      ))}
      <Row verticalAlignment="center" modifiers={[paddingAll(2)]}>
        <Text color={props.streakDays > 0 ? c.streakText : c.muted} maxLines={1} style={{ fontSize: 12, fontWeight: "bold" }}>{props.streakLine}</Text>
      </Row>
    </Column>
  );
};

export const TodayCores = createWidget("TodayCores", TodayCoresAndroid);
export const TodayCoresSmall = createWidget("TodayCoresSmall", TodayCoresSmallAndroid);
