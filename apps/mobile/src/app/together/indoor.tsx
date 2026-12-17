// The timer for an indoor or timed activity in a training-together session: pool swim (lengths), indoor row, spin and
// treadmill (distance), or anything else from Log activity (time alone). Saved like Log activity when finished.
import { t as tx } from "@/lib/i18n";
import { activityKcal } from "@4core/core/activities";
import { localDateKey } from "@4core/core/data";
import { indoorEntry, POOL_LENGTHS, poolDistanceM, togetherActivity, togetherClock, togetherDistance } from "@4core/core/together";
import { planWeek } from "@4core/core/train";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { Minus, Plus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { TogetherStrip } from "@/components/together/TogetherStrip";
import { useActivePlan, useProfile } from "@/data/queries";
import { useMyTogether, useTogetherMembers } from "@/data/together";
import { useTrainActions } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { useUnits } from "@/lib/prefs";
import { Button, Chip, IconButton, space, Text, TextField, useToast } from "@/ui";

const KEY = "together.indoor";
type Saved = { sessionId: string; id: string; startedAt: number };

export default function IndoorTogether() {
  const toast = useToast();
  const unit = useUnits().distance;
  const { current } = useMyTogether();
  const me = (useTogetherMembers(current?.id ?? null).data ?? []).find((m) => m.me);
  const act = togetherActivity(me?.activity ?? "other");
  const plan = useActivePlan();
  const profile = useProfile();
  const { finish } = useTrainActions();
  const [run, setRun] = useState<Saved | null>(null);
  const [now, setNow] = useState(Date.now());
  const [lengths, setLengths] = useState(0);
  const [pool, setPool] = useState(25);
  const [metres, setMetres] = useState("");

  // The start is kept on the phone, so closing the app doesn't lose the time.
  useEffect(() => {
    if (!current) return;
    void AsyncStorage.getItem(KEY).then((raw) => {
      const saved = raw ? (JSON.parse(raw) as Saved) : null;
      if (saved?.sessionId === current.id) return setRun(saved);
      const fresh = { sessionId: current.id, id: randomUUID(), startedAt: Date.now() };
      setRun(fresh);
      void AsyncStorage.setItem(KEY, JSON.stringify(fresh));
    });
  }, [current]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const sec = run ? Math.max(0, Math.round((now - run.startedAt) / 1000)) : 0;
  const distanceM = act?.input === "lengths" ? poolDistanceM(lengths, pool) : act?.input === "distance" ? Math.max(0, Number(metres.replace(",", ".")) || 0) : 0;
  const done = () => {
    if (!run || !act) return;
    const weightKg = profile.data?.weight_kg ? Number(profile.data.weight_kg) : null;
    const kcal = activityKcal(act.activityId ?? "other", "moderate", sec / 60, weightKg, profile.data?.sex === "female" ? "female" : "male");
    const entry = indoorEntry({ id: run.id, activity: act.id, sec, distanceM, kcal, date: localDateKey(new Date()), week: plan.data ? planWeek(plan.data.plan.created_at) : 1, now: Date.now() });
    finish(entry, { planId: null, planSessionId: null });
    void AsyncStorage.removeItem(KEY);
    haptic.success();
    toast(tx("screens:together.indoor.logged", { label: act.label }));
    router.replace({ pathname: "/together/summary", params: { id: run.sessionId } });
  };

  return (
    <SheetScreen title={act?.label ?? tx("screens:together.indoor.trainingTogether")} footer={<Button label={tx("screens:together.indoor.finish")} onPress={done} disabled={!run || sec < 60} />} numberPad={act?.input === "distance"}>
      <TogetherStrip workoutId={run?.id ?? null} line={{ elapsedSec: sec, distanceM }} />
      <Text variant="display" align="center" style={{ fontSize: 64 }} accessibilityLabel={tx("screens:together.indoor.time", { togetherClock: togetherClock(sec) })}>{togetherClock(sec)}</Text>
      {act?.input === "lengths" ? (
        <View style={{ gap: space.md, alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xl }}>
            <IconButton icon={<Minus size={22} />} label={tx("screens:together.indoor.oneLengthLess")} onPress={() => setLengths((n) => Math.max(0, n - 1))} />
            <View style={{ alignItems: "center", minWidth: 96 }}>
              <Text variant="display">{lengths}</Text>
              <Text tone="muted">{tx("screens:together.indoor.lengths", { togetherDistance: togetherDistance(distanceM, "swim-pool", unit) })}</Text>
            </View>
            <IconButton icon={<Plus size={22} />} label={tx("screens:together.indoor.oneLengthMore")} size={64} variant="accent" onPress={() => { haptic.tap(); setLengths((n) => n + 1); }} />
          </View>
          <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap", justifyContent: "center" }}>
            {POOL_LENGTHS.map((p) => <Chip key={p} label={tx("screens:together.indoor.mPool", { p })} selected={pool === p} onPress={() => setPool(p)} />)}
          </View>
        </View>
      ) : act?.input === "distance" ? (
        <TextField label={tx("screens:together.indoor.distanceInMetres")} value={metres} onChangeText={setMetres} keyboardType="number-pad" placeholder="5000" />
      ) : (
        <Text tone="muted" align="center">{tx("screens:together.indoor.timeOnlyYourFriendsSee")}</Text>
      )}
    </SheetScreen>
  );
}
