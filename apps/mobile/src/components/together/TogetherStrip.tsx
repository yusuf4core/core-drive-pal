// The live strip in the logger, the GPS screen and the indoor timer: everyone in the session, with their
// current exercise and sets, or time and distance. Weights only for members who chose to show them. Live through
// Supabase Realtime (data/together.ts).
import { t as tx } from "@/lib/i18n";
import { sharedRestLeft, stripLine, togetherActivity, type LiveMember } from "@4core/core/together";
import { restClockLabel } from "@4core/core/rest-announcements";
import { router } from "expo-router";
import { SlidersHorizontal, Users } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, Switch, useWindowDimensions, View } from "react-native";
import { Avatar } from "@/components/squad/Avatar";
import { useMyTogether, useSendLive, useTogetherActions, useTogetherMembers, type LiveLine } from "@/data/together";
import { useUnits } from "@/lib/prefs";
import { immersive, radius, space, switchColours, Text, useColours } from "@/ui";

export type StripMember = LiveMember & { avatarPath: string | null; me: boolean };

/**
 * The strip for the member's open session, or nothing outside one. It also sends the member's own line (`line`) and
 * links the workout being recorded (`workoutId`), so it counts for the session and its bonus.
 */
export function TogetherStrip({ onDark = false, workoutId = null, line = null, settings }: { onDark?: boolean; workoutId?: string | null; line?: LiveLine | null; settings?: { showWeights: boolean; onShowWeights: (on: boolean) => void } }) {
  const { current } = useMyTogether();
  const members = useTogetherMembers(current?.id ?? null);
  const { link } = useTogetherActions();
  const linked = useRef<string | null>(null);
  useEffect(() => {
    if (!current || !workoutId || linked.current === `${current.id}:${workoutId}`) return;
    linked.current = `${current.id}:${workoutId}`;
    link.mutate({ sessionId: current.id, workoutId });
  }, [current, workoutId, link]);
  useSendLive(current, line);
  if (!current || !members.data?.length) return null;
  return <StripView members={members.data} restUntil={current.restUntil} onDark={onDark} onPress={() => router.push("/together")} {...(settings ? { settings } : {})} />;
}

/** Below this width, or at large text sizes, everyone gets a full-width row instead of two to a line. */
const TWO_UP_MIN_WIDTH = 340;

/**
 * The strip itself, from members as given: the live one above, and the development preview. The member's own row comes
 * first, full width and never cut short. Everyone else gets a compact tile, two to a line, whose line of detail wraps
 * to a second line. Names are never cut. Theme colours, except `onDark` on the always-dark GPS screen.
 */
export function StripView({ members, restUntil, onDark = false, onPress, settings, startOpen = false }: {
  members: StripMember[]; restUntil: number | null; onDark?: boolean; onPress?: () => void; startOpen?: boolean;
  /** Show my weights, for strength: a settings button in the strip opens a real switch. */
  settings?: { showWeights: boolean; onShowWeights: (on: boolean) => void };
}) {
  const c = useColours();
  const unit = useUnits().distance;
  const { width, fontScale } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState(startOpen);
  const [boxWidth, setBoxWidth] = useState(width);
  const rest = sharedRestLeft(restUntil, now);
  useEffect(() => {
    if (restUntil == null || restUntil < Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [restUntil]);
  const tone = onDark
    ? { bg: immersive.surface, tile: immersive.ground, text: immersive.text, muted: immersive.muted, accent: immersive.accent, mark: immersive.accentMark, line: immersive.raised }
    : { bg: c.surface, tile: c.surface2, text: c.text, muted: c.textMuted, accent: c.accentText, mark: c.accentMark, line: c.border };
  const me = members.find((m) => m.me) ?? null;
  const others = members.filter((m) => !m.me);
  const twoUp = fontScale <= 1.3 && boxWidth >= TWO_UP_MIN_WIDTH;
  const label = (m: StripMember) => tx("screens:together.strip.memberLabel", { name: m.me ? tx("common:people.you") : m.firstName, activity: togetherActivity(m.activity)?.label ?? "", line: stripLine(m, unit) });
  return (
    <View onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)} style={{ gap: space.sm, padding: space.md, borderRadius: radius.inner, backgroundColor: tone.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Pressable onPress={onPress} accessibilityRole={onPress ? "button" : "text"} accessibilityLabel={tx("screens:together.togetherStrip.trainingTogetherPeopleOpenThe", { length: members.filter((m) => !m.left).length })}
          hitSlop={6} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 32 }}>
          <Users size={16} color={tone.accent} />
          <Text variant="label" style={{ color: tone.text, flexShrink: 1 }}>{tx("screens:together.togetherStrip.trainingTogether", { length: members.filter((m) => !m.left).length })}</Text>
        </Pressable>
        {rest != null ? <Text variant="label" style={{ color: tone.accent }} accessibilityRole="timer" accessibilityLabel={restClockLabel(rest)}>{tx("screens:together.togetherStrip.rest", { value: Math.floor(rest / 60), padStart: String(rest % 60).padStart(2, "0") })}</Text> : null}
        {settings ? (
          <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={tx("screens:together.togetherStrip.stripSettings")} accessibilityState={{ expanded: open }} hitSlop={8}
            style={{ width: 36, height: 36, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: open ? tone.tile : "transparent" }}>
            <SlidersHorizontal size={18} color={tone.text} />
          </Pressable>
        ) : null}
      </View>
      {settings && open ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: tone.tile }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong" style={{ color: tone.text }}>{tx("screens:together.togetherStrip.showMyWeights")}</Text>
            <Text variant="caption" style={{ color: tone.muted }}>{tx("screens:together.togetherStrip.friendsHereSeeTheLast")}</Text>
          </View>
          <Switch value={settings.showWeights} onValueChange={settings.onShowWeights} {...switchColours(tone.mark, settings.showWeights)} accessibilityLabel={tx("screens:together.togetherStrip.showMyWeights")} />
        </View>
      ) : null}
      {me ? (
        <View accessible accessibilityLabel={label(me)} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.sm, borderRadius: radius.inner, borderWidth: 1, borderColor: tone.accent }}>
          <Avatar name={me.firstName} path={me.avatarPath} size={32} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="label" style={{ color: tone.text }}>{tx("screens:together.togetherStrip.you")}</Text>
            <Text variant="caption" style={{ color: tone.muted }}>{stripLine(me, unit)}</Text>
          </View>
        </View>
      ) : null}
      {others.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {others.map((m) => (
            <View key={m.userId} accessible accessibilityLabel={label(m)}
              style={{ flexBasis: twoUp ? "48%" : "100%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.sm, borderRadius: radius.inner, backgroundColor: tone.tile, opacity: m.left && !m.finished ? 0.55 : 1 }}>
              <Avatar name={m.firstName} path={m.avatarPath} size={28} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="label" style={{ color: tone.text }}>{m.firstName}</Text>
                <Text variant="caption" numberOfLines={2} style={{ color: tone.muted }}>{stripLine(m, unit)}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Show my weights, per session, kept while the app is open. Off unless the member turns it on. */
const shown = new Map<string, boolean>();

/**
 * The strip in the logger: sends the exercise and working sets done, the weight only with Show my weights on, links the
 * workout, and starts the shared rest timer for everyone when the member's own rest starts.
 */
export function LoggerTogether({ workoutId, exercise, sets, weight, restEndsAt }: { workoutId: string; exercise: string | null; sets: number; weight: string | null; restEndsAt: number | null }) {
  const { current } = useMyTogether();
  const { rest } = useTogetherActions();
  const [show, setShow] = useState(current ? (shown.get(current.id) ?? false) : false);
  const sentRest = useRef<number | null>(null);
  useEffect(() => {
    if (!current?.sharedRest || restEndsAt === null || sentRest.current === restEndsAt) return;
    sentRest.current = restEndsAt;
    const seconds = Math.round((restEndsAt - Date.now()) / 1000);
    if (seconds > 0) rest.mutate({ sessionId: current.id, seconds });
  }, [current, restEndsAt, rest]);
  if (!current) return null;
  const set = (on: boolean) => {
    shown.set(current.id, on);
    setShow(on);
  };
  return <TogetherStrip workoutId={workoutId} line={{ exercise, sets, weight: show ? weight : null, showWeights: show }} settings={{ showWeights: show, onShowWeights: set }} />;
}
