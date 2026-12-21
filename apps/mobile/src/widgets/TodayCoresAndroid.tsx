// The Android home-screen widgets: today's 4 Cores and the streak, drawn by Glance through expo-widgets. Android does
// not tell a widget its size, so there are two: TodayCores (4 x 2) and TodayCoresSmall (2 x 2). Same rules as the
// iPhone widget (TodayCores.tsx): only the Cores and the streak, a tap opens Today, colours come in through props.
import { Box, CircularProgressIndicator, Column, Row, Text } from "@expo/ui/jetpack-compose";
import { background, fillMaxSize, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { TodayCoresProps } from "./TodayCores";

const TodayCoresAndroid = (props: TodayCoresProps, env: WidgetEnvironment) => {
  "widget";
  const c = env.colorScheme === "dark" ? props.colours.dark : props.colours.light;
  // expo-widgets turns this into a tap that opens the link; @expo/ui has no helper for it on Android yet.
  const open = { $type: "openURL", url: props.url };
  const ring = (id: "energy" | "performance" | "hydration" | "recovery", pct: number) => (
    <Box contentAlignment="center" modifiers={[size(48, 48)]}>
      <CircularProgressIndicator progress={pct / 100} color={c.core[id]} trackColor={c.track[id]} modifiers={[size(48, 48)]} />
      <Text color={c.text} style={{ fontSize: 13, fontWeight: "bold" }}>{props.signedIn ? `${pct}` : "-"}</Text>
    </Box>
  );
  if (!props.signedIn) {
    return (
      <Column modifiers={[fillMaxSize(), background(c.bg), paddingAll(14), open]}>
        <Text color={c.text} style={{ fontSize: 15, fontWeight: "bold" }}>{props.title}</Text>
        <Text color={c.muted} style={{ fontSize: 13 }}>{props.message}</Text>
      </Column>
    );
  }
  return (
    <Column verticalAlignment="center" modifiers={[fillMaxSize(), background(c.bg), paddingAll(12), open]}>
      <Row verticalAlignment="center">
        <Text color={c.text} style={{ fontSize: 15, fontWeight: "bold" }}>{`${props.title}   `}</Text>
        <Text color={props.streakDays > 0 ? c.streak : c.muted} style={{ fontSize: 13, fontWeight: "bold" }}>{props.streakLine}</Text>
      </Row>
      <Row verticalAlignment="top" modifiers={[paddingAll(2)]}>
        {props.cores.map((core) => (
          <Column key={core.id} horizontalAlignment="center" modifiers={[width(72), paddingAll(2)]}>
            {ring(core.id, core.pct)}
            <Text color={c.muted} maxLines={1} style={{ fontSize: 11 }}>{core.label}</Text>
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
  const ring = (id: "energy" | "performance" | "hydration" | "recovery", pct: number) => (
    <Box contentAlignment="center" modifiers={[size(44, 44)]}>
      <CircularProgressIndicator progress={pct / 100} color={c.core[id]} trackColor={c.track[id]} modifiers={[size(44, 44)]} />
      <Text color={c.text} style={{ fontSize: 12, fontWeight: "bold" }}>{props.signedIn ? `${pct}` : "-"}</Text>
    </Box>
  );
  if (!props.signedIn) {
    return (
      <Column modifiers={[fillMaxSize(), background(c.bg), paddingAll(12), open]}>
        <Text color={c.text} style={{ fontSize: 14, fontWeight: "bold" }}>{props.title}</Text>
        <Text color={c.muted} style={{ fontSize: 12 }}>{props.message}</Text>
      </Column>
    );
  }
  const [a, b, d, e] = props.cores;
  return (
    <Column horizontalAlignment="center" verticalAlignment="center" modifiers={[fillMaxSize(), background(c.bg), paddingAll(8), open]}>
      <Row>
        <Box modifiers={[paddingAll(3)]}>{a ? ring(a.id, a.pct) : null}</Box>
        <Box modifiers={[paddingAll(3)]}>{b ? ring(b.id, b.pct) : null}</Box>
      </Row>
      <Row>
        <Box modifiers={[paddingAll(3)]}>{d ? ring(d.id, d.pct) : null}</Box>
        <Box modifiers={[paddingAll(3)]}>{e ? ring(e.id, e.pct) : null}</Box>
      </Row>
      <Text color={props.streakDays > 0 ? c.streak : c.muted} maxLines={1} style={{ fontSize: 12, fontWeight: "bold" }}>{props.streakLine}</Text>
    </Column>
  );
};

export const TodayCores = createWidget("TodayCores", TodayCoresAndroid);
export const TodayCoresSmall = createWidget("TodayCoresSmall", TodayCoresSmallAndroid);
