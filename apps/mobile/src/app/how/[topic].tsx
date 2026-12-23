// “How this is worked out”: one short sheet for each rule. The words and numbers are packages/core/src/how-worked-out.ts.
import { ageOn } from "@4core/core/game-replay";
import { HOW_TOPICS, howWorkedOut, type HowTopic } from "@4core/core/how-worked-out";
import { useLocalSearchParams } from "expo-router";
import { HowSheetView } from "@/components/HowSheetView";
import { useTodayCores } from "@/data/fuel";
import { useGameState, useProfile } from "@/data/queries";
import { useUnits } from "@/lib/prefs";

export default function HowSheetScreen() {
  const { topic: raw } = useLocalSearchParams<{ topic: string }>();
  const topic = (HOW_TOPICS as readonly string[]).includes(raw ?? "") ? (raw as HowTopic) : "xp";
  const today = useTodayCores();
  const game = useGameState();
  const units = useUnits();
  const p = useProfile().data;
  const bodyweightKg = Number(p?.weight_kg ?? 0);
  const sheet = howWorkedOut(topic, {
    targets: today.cores?.targets,
    xp: game.data?.xp,
    strength: p && bodyweightKg > 0 ? { sex: p.sex === "female" ? "female" : "male", age: ageOn(p.date_of_birth, Date.now()), bodyweightKg } : null,
    liquidUnit: units.liquid,
    age: p ? ageOn(p.date_of_birth, Date.now()) : null,
  });

  return <HowSheetView sheet={sheet} />;
}
