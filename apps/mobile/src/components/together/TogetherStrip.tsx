// The live strip at the top of the logger, the GPS screen and the indoor timer: everyone in the session, with their
// current exercise and sets, or time and distance. Weights only for members who chose to show them. Live through
// Supabase Realtime (data/together.ts).
import { sharedRestLeft, stripLine, togetherActivity, type LiveMember } from "@4core/core/together";
import { router } from "expo-router";
import { Users } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Avatar } from "@/components/squad/Avatar";
import { useMyTogether, useSendLive, useTogetherActions, useTogetherMembers, type LiveLine } from "@/data/together";
import { useUnits } from "@/lib/prefs";
import { immersive, radius, space, Text, useColours } from "@/ui";

export type StripMember = LiveMember & { avatarPath: string | null; me: boolean };

/**
 * The strip for the member's open session, or nothing outside one. It also sends the member's own line (`line`) and
 * links the workout being recorded (`workoutId`), so it counts for the session and its bonus.
 */
export function TogetherStrip({ onDark = false, workoutId = null, line = null }: { onDark?: boolean; workoutId?: string | null; line?: LiveLine | null }) {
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
  return <StripView members={members.data} restUntil={current.restUntil} onDark={onDark} onPress={() => router.push("/together")} />;
}

/** The strip itself, from members as given: the live one above, and the development preview. */
export function StripView({ members, restUntil, onDark = false, onPress }: { members: StripMember[]; restUntil: number | null; onDark?: boolean; onPress?: () => void }) {
  const c = useColours();
  const unit = useUnits().distance;
  const [now, setNow] = useState(Date.now());
  const rest = sharedRestLeft(restUntil, now);
  useEffect(() => {
    if (restUntil == null || restUntil < Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [restUntil]);
  const text = onDark ? immersive.text : c.text;
  const muted = onDark ? immersive.muted : c.textMuted;
  const shown = [...members].sort((a, b) => Number(b.me) - Number(a.me));
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={`Training together, ${members.length} people. Open the session`}
      style={{ gap: space.xs, paddingVertical: space.sm, borderRadius: radius.inner, backgroundColor: onDark ? immersive.surface : c.surface }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.md }}>
        <Users size={14} color={onDark ? immersive.text : c.accentText} />
        <Text variant="caption" style={{ color: muted, flex: 1 }}>Training together · {members.filter((m) => !m.left).length}</Text>
        {rest != null && <Text variant="label" style={{ color: onDark ? immersive.text : c.accentText }} accessibilityLiveRegion="polite">Rest {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, "0")}</Text>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingHorizontal: space.md }}>
        {shown.map((m) => (
          <View key={m.userId} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, opacity: m.left && !m.finished ? 0.5 : 1, maxWidth: 220 }}
            accessible accessibilityLabel={`${m.me ? "You" : m.firstName}, ${togetherActivity(m.activity)?.label ?? ""}. ${stripLine(m, unit)}`}>
            <Avatar name={m.firstName} path={m.avatarPath} size={32} />
            <View style={{ flexShrink: 1 }}>
              <Text variant="label" numberOfLines={1} style={{ color: text }}>{m.me ? "You" : m.firstName}</Text>
              <Text variant="caption" numberOfLines={1} style={{ color: muted }}>{stripLine(m, unit)}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </Pressable>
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
  const toggle = () => {
    shown.set(current.id, !show);
    setShow(!show);
  };
  return (
    <View style={{ gap: space.xs }}>
      <TogetherStrip onDark workoutId={workoutId} line={{ exercise, sets, weight: show ? weight : null, showWeights: show }} />
      <Pressable onPress={toggle} accessibilityRole="switch" accessibilityState={{ checked: show }} hitSlop={8} style={{ alignSelf: "flex-start", paddingHorizontal: space.xs }}>
        <Text variant="caption" style={{ color: immersive.muted }}>Show my weights: {show ? "On" : "Off"}</Text>
      </Pressable>
    </View>
  );
}
