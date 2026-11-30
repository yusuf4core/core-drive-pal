import { useEffect, useState } from "react";
import { Chip, F, Sheet } from "./ui";
import { MUSCLE_LABELS, type Exercise, type MuscleZone, type PoseKey } from "@/lib/fc/exercises";

type Pt = [number, number];
type Frame = {
  head: Pt;
  neck: Pt;
  hip: Pt;
  elbow: Pt;
  hand: Pt;
  knee: Pt;
  foot: Pt;
  prop?: [Pt, Pt] | undefined;
  bench?: [Pt, Pt] | undefined;
};

const POSES: Record<PoseKey, [Frame, Frame]> = {
  bench: [
    { head: [22, 54], neck: [30, 56], hip: [58, 56], elbow: [38, 66], hand: [38, 46], knee: [70, 56], foot: [72, 76], prop: [[28, 46], [48, 46]], bench: [[18, 62], [68, 62]] },
    { head: [22, 54], neck: [30, 56], hip: [58, 56], elbow: [38, 42], hand: [38, 24], knee: [70, 56], foot: [72, 76], prop: [[26, 24], [50, 24]], bench: [[18, 62], [68, 62]] },
  ],
  press: [
    { head: [48, 26], neck: [48, 34], hip: [48, 56], elbow: [38, 42], hand: [42, 30], knee: [46, 70], foot: [46, 84], prop: [[30, 30], [64, 30]] },
    { head: [48, 26], neck: [48, 34], hip: [48, 56], elbow: [46, 22], hand: [48, 10], knee: [46, 70], foot: [46, 84], prop: [[34, 10], [62, 10]] },
  ],
  pushup: [
    { head: [24, 52], neck: [32, 56], hip: [60, 62], elbow: [32, 70], hand: [30, 78], knee: [72, 70], foot: [82, 78] },
    { head: [22, 66], neck: [30, 68], hip: [58, 70], elbow: [40, 64], hand: [30, 78], knee: [72, 73], foot: [82, 78] },
  ],
  fly: [
    { head: [48, 24], neck: [48, 32], hip: [48, 56], elbow: [28, 38], hand: [16, 40], knee: [46, 70], foot: [46, 84], prop: [[16, 40], [80, 40]] },
    { head: [48, 24], neck: [48, 32], hip: [48, 56], elbow: [42, 38], hand: [48, 34], knee: [46, 70], foot: [46, 84], prop: [[40, 34], [56, 34]] },
  ],
  dip: [
    { head: [46, 24], neck: [46, 32], hip: [48, 52], elbow: [56, 42], hand: [48, 48], knee: [54, 66], foot: [50, 76], bench: [[34, 48], [62, 48]] },
    { head: [46, 38], neck: [46, 46], hip: [48, 64], elbow: [62, 42], hand: [48, 48], knee: [54, 76], foot: [50, 84], bench: [[34, 48], [62, 48]] },
  ],
  row: [
    { head: [28, 36], neck: [36, 42], hip: [58, 52], elbow: [38, 58], hand: [36, 72], knee: [60, 68], foot: [58, 84], prop: [[26, 72], [46, 72]] },
    { head: [28, 36], neck: [36, 42], hip: [58, 52], elbow: [50, 40], hand: [46, 52], knee: [60, 68], foot: [58, 84], prop: [[36, 52], [56, 52]] },
  ],
  pulldown: [
    { head: [48, 34], neck: [48, 42], hip: [48, 64], elbow: [36, 28], hand: [34, 14], knee: [62, 66], foot: [62, 82], prop: [[22, 14], [74, 14]], bench: [[36, 68], [58, 68]] },
    { head: [48, 34], neck: [48, 42], hip: [48, 64], elbow: [38, 50], hand: [44, 42], knee: [62, 66], foot: [62, 82], prop: [[28, 42], [68, 42]], bench: [[36, 68], [58, 68]] },
  ],
  pullup: [
    { head: [48, 36], neck: [48, 44], hip: [48, 64], elbow: [42, 28], hand: [44, 14], knee: [50, 76], foot: [48, 86], prop: [[24, 14], [72, 14]] },
    { head: [48, 18], neck: [48, 26], hip: [48, 48], elbow: [34, 34], hand: [44, 14], knee: [50, 62], foot: [48, 74], prop: [[24, 14], [72, 14]] },
  ],
  curl: [
    { head: [46, 22], neck: [46, 30], hip: [46, 54], elbow: [46, 46], hand: [48, 62], knee: [48, 70], foot: [48, 84], prop: [[44, 62], [54, 62]] },
    { head: [46, 22], neck: [46, 30], hip: [46, 54], elbow: [48, 46], hand: [36, 34], knee: [48, 70], foot: [48, 84], prop: [[32, 34], [42, 34]] },
  ],
  tricep: [
    { head: [46, 22], neck: [46, 30], hip: [46, 54], elbow: [48, 44], hand: [38, 38], knee: [48, 70], foot: [48, 84], prop: [[34, 38], [44, 38]] },
    { head: [46, 22], neck: [46, 30], hip: [46, 54], elbow: [48, 44], hand: [48, 62], knee: [48, 70], foot: [48, 84], prop: [[44, 62], [54, 62]] },
  ],
  squat: [
    { head: [48, 20], neck: [48, 28], hip: [48, 52], elbow: [38, 34], hand: [44, 28], knee: [50, 68], foot: [48, 84], prop: [[32, 28], [64, 28]] },
    { head: [44, 38], neck: [46, 46], hip: [58, 64], elbow: [36, 50], hand: [42, 46], knee: [38, 66], foot: [48, 84], prop: [[30, 46], [60, 46]] },
  ],
  hinge: [
    { head: [48, 20], neck: [48, 28], hip: [48, 52], elbow: [46, 44], hand: [44, 60], knee: [48, 68], foot: [48, 84], prop: [[34, 60], [54, 60]] },
    { head: [26, 40], neck: [34, 44], hip: [60, 50], elbow: [38, 58], hand: [40, 72], knee: [54, 68], foot: [50, 84], prop: [[30, 72], [50, 72]] },
  ],
  lunge: [
    { head: [48, 20], neck: [48, 28], hip: [48, 52], elbow: [46, 44], hand: [46, 58], knee: [46, 68], foot: [46, 84] },
    { head: [44, 34], neck: [44, 42], hip: [48, 62], elbow: [44, 56], hand: [44, 68], knee: [32, 66], foot: [32, 84], prop: [[60, 76], [70, 84]] },
  ],
  leg_ext: [
    { head: [38, 26], neck: [38, 34], hip: [42, 58], elbow: [42, 48], hand: [42, 58], knee: [62, 58], foot: [60, 78], bench: [[30, 62], [62, 62]] },
    { head: [38, 26], neck: [38, 34], hip: [42, 58], elbow: [42, 48], hand: [42, 58], knee: [62, 58], foot: [82, 56], bench: [[30, 62], [62, 62]] },
  ],
  calf: [
    { head: [48, 22], neck: [48, 30], hip: [48, 54], elbow: [44, 44], hand: [44, 56], knee: [48, 70], foot: [48, 84] },
    { head: [48, 16], neck: [48, 24], hip: [48, 48], elbow: [44, 38], hand: [44, 50], knee: [48, 64], foot: [52, 82] },
  ],
  carry: [
    { head: [48, 20], neck: [48, 28], hip: [48, 52], elbow: [46, 44], hand: [46, 60], knee: [42, 68], foot: [38, 84], prop: [[40, 62], [52, 62]] },
    { head: [48, 20], neck: [48, 28], hip: [48, 52], elbow: [48, 44], hand: [48, 60], knee: [54, 68], foot: [58, 84], prop: [[42, 62], [54, 62]] },
  ],
  plank: [
    { head: [20, 56], neck: [28, 58], hip: [54, 60], elbow: [28, 74], hand: [20, 74], knee: [68, 66], foot: [82, 74] },
    { head: [20, 54], neck: [28, 56], hip: [54, 58], elbow: [28, 74], hand: [20, 74], knee: [68, 64], foot: [82, 74] },
  ],
  crunch: [
    { head: [22, 68], neck: [30, 70], hip: [52, 72], elbow: [28, 58], hand: [24, 64], knee: [66, 56], foot: [76, 74] },
    { head: [34, 52], neck: [38, 60], hip: [52, 72], elbow: [44, 52], hand: [48, 54], knee: [66, 56], foot: [76, 74] },
  ],
  twist: [
    { head: [48, 24], neck: [48, 32], hip: [48, 56], elbow: [36, 42], hand: [26, 42], knee: [48, 70], foot: [48, 84], prop: [[22, 42], [32, 42]] },
    { head: [48, 24], neck: [48, 32], hip: [48, 56], elbow: [60, 42], hand: [70, 42], knee: [48, 70], foot: [48, 84], prop: [[66, 42], [76, 42]] },
  ],
  run: [
    { head: [50, 22], neck: [48, 30], hip: [44, 52], elbow: [36, 40], hand: [30, 34], knee: [58, 64], foot: [54, 82] },
    { head: [50, 22], neck: [48, 30], hip: [44, 52], elbow: [56, 40], hand: [64, 34], knee: [32, 66], foot: [24, 80] },
  ],
  bike: [
    { head: [52, 24], neck: [48, 32], hip: [42, 54], elbow: [58, 38], hand: [68, 36], knee: [58, 62], foot: [54, 78], bench: [[34, 56], [48, 56]] },
    { head: [52, 24], neck: [48, 32], hip: [42, 54], elbow: [58, 38], hand: [68, 36], knee: [52, 72], foot: [62, 82], bench: [[34, 56], [48, 56]] },
  ],
  row_erg: [
    { head: [54, 30], neck: [50, 38], hip: [42, 60], elbow: [62, 46], hand: [72, 46], knee: [60, 56], foot: [72, 74], bench: [[30, 64], [52, 64]] },
    { head: [34, 32], neck: [36, 40], hip: [42, 60], elbow: [28, 48], hand: [40, 46], knee: [58, 66], foot: [74, 74], bench: [[30, 64], [52, 64]] },
  ],
  jump: [
    { head: [48, 36], neck: [48, 44], hip: [54, 62], elbow: [60, 54], hand: [66, 62], knee: [40, 66], foot: [48, 84] },
    { head: [48, 14], neck: [48, 22], hip: [48, 42], elbow: [38, 22], hand: [34, 12], knee: [48, 56], foot: [48, 68] },
  ],
  stretch: [
    { head: [34, 36], neck: [38, 44], hip: [52, 60], elbow: [32, 56], hand: [32, 74], knee: [36, 66], foot: [36, 82] },
    { head: [34, 30], neck: [38, 38], hip: [52, 60], elbow: [38, 24], hand: [42, 12], knee: [36, 66], foot: [36, 82] },
  ],
};

function highlightPart(muscles: MuscleZone[]): "upper" | "arms" | "core" | "lower" {
  const first = muscles[0];
  if (!first) return "upper";
  if (["quads", "hamstrings", "glutes", "calves"].includes(first)) return "lower";
  if (["abs", "obliques", "lower_back"].includes(first)) return "core";
  if (["biceps", "triceps", "forearms"].includes(first)) return "arms";
  return "upper";
}

export function ExerciseFigure({
  pose,
  primaryMuscles,
  size = 64,
  animate = true,
}: {
  pose: PoseKey;
  primaryMuscles: MuscleZone[];
  size?: number | undefined;
  animate?: boolean | undefined;
}) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!animate || typeof window === "undefined") return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setStep((v) => (v === 0 ? 1 : 0)), 1400);
    return () => window.clearInterval(id);
  }, [animate]);

  const frames = POSES[pose] ?? POSES.squat;
  const f = frames[step] ?? frames[0];
  const part = highlightPart(primaryMuscles);
  const baseStroke = "var(--fc-text)";
  const accentStroke = "var(--fc-accent-text)";
  const trans = { transition: "all 480ms cubic-bezier(0.22, 1, 0.36, 1)" } as const;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      style={{
        borderRadius: 12,
        background: "var(--fc-surface-2)",
        border: "1px solid var(--fc-border)",
        flexShrink: 0,
        display: "block",
      }}
    >
      {/* Floor guide */}
      <line x1="12" y1="86" x2="84" y2="86" stroke="var(--fc-border-strong)" strokeWidth="1.5" strokeLinecap="round" />
      {f.bench && (
        <line x1={f.bench[0][0]} y1={f.bench[0][1]} x2={f.bench[1][0]} y2={f.bench[1][1]} stroke="var(--fc-text-muted)" strokeWidth="2.5" strokeLinecap="round" style={trans} />
      )}
      {f.prop && (
        <line x1={f.prop[0][0]} y1={f.prop[0][1]} x2={f.prop[1][0]} y2={f.prop[1][1]} stroke="var(--fc-text-muted)" strokeWidth="2.5" strokeLinecap="round" style={trans} />
      )}
      {/* Torso */}
      <line
        x1={f.neck[0]}
        y1={f.neck[1]}
        x2={f.hip[0]}
        y2={f.hip[1]}
        stroke={part === "upper" || part === "core" ? accentStroke : baseStroke}
        strokeWidth={part === "upper" || part === "core" ? 4 : 3}
        strokeLinecap="round"
        style={trans}
      />
      {/* Arm */}
      <polyline
        points={`${f.neck[0]},${f.neck[1]} ${f.elbow[0]},${f.elbow[1]} ${f.hand[0]},${f.hand[1]}`}
        stroke={part === "arms" || part === "upper" ? accentStroke : baseStroke}
        strokeWidth={part === "arms" ? 3.5 : 2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={trans}
      />
      {/* Leg */}
      <polyline
        points={`${f.hip[0]},${f.hip[1]} ${f.knee[0]},${f.knee[1]} ${f.foot[0]},${f.foot[1]}`}
        stroke={part === "lower" ? accentStroke : baseStroke}
        strokeWidth={part === "lower" ? 3.8 : 2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={trans}
      />
      {/* Head */}
      <circle cx={f.head[0]} cy={f.head[1]} r="6.5" stroke={baseStroke} strokeWidth="2.5" fill="var(--fc-surface)" style={trans} />
    </svg>
  );
}

export function BodyMuscleMap({
  primary,
  secondary,
}: {
  primary: MuscleZone[];
  secondary: MuscleZone[];
}) {
  const fillFor = (zone: MuscleZone) => {
    if (primary.includes(zone)) return "#5802ae";
    if (secondary.includes(zone)) return "rgba(155, 92, 255, 0.36)";
    return "var(--fc-track)";
  };
  const stroke = "var(--fc-border-strong)";

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
      {/* Front silhouette */}
      <div style={{ background: "var(--fc-surface-2)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <span style={{ ...F.data, color: "var(--fc-text-muted)", fontWeight: 600 }}>Front</span>
        <svg width="108" height="164" viewBox="0 0 110 170" fill="none" role="img" aria-label="Front muscle map">
          <circle cx="55" cy="16" r="10" fill="var(--fc-surface)" stroke={stroke} strokeWidth="1.5" />
          {/* Front & side delts */}
          <rect x="26" y="30" width="12" height="14" rx="5" fill={fillFor("front_delts") !== "var(--fc-track)" ? fillFor("front_delts") : fillFor("side_delts")} stroke={stroke} strokeWidth="1" />
          <rect x="72" y="30" width="12" height="14" rx="5" fill={fillFor("front_delts") !== "var(--fc-track)" ? fillFor("front_delts") : fillFor("side_delts")} stroke={stroke} strokeWidth="1" />
          {/* Chest */}
          <rect x="38" y="31" width="34" height="18" rx="6" fill={fillFor("chest")} stroke={stroke} strokeWidth="1" />
          {/* Biceps & Forearms */}
          <rect x="23" y="45" width="10" height="18" rx="4" fill={fillFor("biceps")} stroke={stroke} strokeWidth="1" />
          <rect x="77" y="45" width="10" height="18" rx="4" fill={fillFor("biceps")} stroke={stroke} strokeWidth="1" />
          <rect x="21" y="64" width="9" height="18" rx="4" fill={fillFor("forearms")} stroke={stroke} strokeWidth="1" />
          <rect x="80" y="64" width="9" height="18" rx="4" fill={fillFor("forearms")} stroke={stroke} strokeWidth="1" />
          {/* Abs & Obliques */}
          <rect x="44" y="51" width="22" height="30" rx="5" fill={fillFor("abs")} stroke={stroke} strokeWidth="1" />
          <rect x="36" y="52" width="7" height="26" rx="3" fill={fillFor("obliques")} stroke={stroke} strokeWidth="1" />
          <rect x="67" y="52" width="7" height="26" rx="3" fill={fillFor("obliques")} stroke={stroke} strokeWidth="1" />
          {/* Quads */}
          <rect x="37" y="84" width="16" height="40" rx="7" fill={fillFor("quads")} stroke={stroke} strokeWidth="1" />
          <rect x="57" y="84" width="16" height="40" rx="7" fill={fillFor("quads")} stroke={stroke} strokeWidth="1" />
          {/* Shins / Calves */}
          <rect x="39" y="126" width="12" height="32" rx="5" fill={fillFor("calves")} stroke={stroke} strokeWidth="1" />
          <rect x="59" y="126" width="12" height="32" rx="5" fill={fillFor("calves")} stroke={stroke} strokeWidth="1" />
        </svg>
      </div>

      {/* Back silhouette */}
      <div style={{ background: "var(--fc-surface-2)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <span style={{ ...F.data, color: "var(--fc-text-muted)", fontWeight: 600 }}>Back</span>
        <svg width="108" height="164" viewBox="0 0 110 170" fill="none" role="img" aria-label="Back muscle map">
          <circle cx="55" cy="16" r="10" fill="var(--fc-surface)" stroke={stroke} strokeWidth="1.5" />
          {/* Rear delts */}
          <rect x="26" y="30" width="12" height="14" rx="5" fill={fillFor("rear_delts")} stroke={stroke} strokeWidth="1" />
          <rect x="72" y="30" width="12" height="14" rx="5" fill={fillFor("rear_delts")} stroke={stroke} strokeWidth="1" />
          {/* Upper back & Lats */}
          <rect x="39" y="30" width="32" height="17" rx="5" fill={fillFor("upper_back")} stroke={stroke} strokeWidth="1" />
          <rect x="36" y="48" width="38" height="18" rx="6" fill={fillFor("lats")} stroke={stroke} strokeWidth="1" />
          {/* Lower back */}
          <rect x="43" y="67" width="24" height="14" rx="4" fill={fillFor("lower_back")} stroke={stroke} strokeWidth="1" />
          {/* Triceps & Forearms */}
          <rect x="23" y="45" width="10" height="18" rx="4" fill={fillFor("triceps")} stroke={stroke} strokeWidth="1" />
          <rect x="77" y="45" width="10" height="18" rx="4" fill={fillFor("triceps")} stroke={stroke} strokeWidth="1" />
          <rect x="21" y="64" width="9" height="18" rx="4" fill={fillFor("forearms")} stroke={stroke} strokeWidth="1" />
          <rect x="80" y="64" width="9" height="18" rx="4" fill={fillFor("forearms")} stroke={stroke} strokeWidth="1" />
          {/* Glutes */}
          <rect x="37" y="83" width="36" height="18" rx="8" fill={fillFor("glutes")} stroke={stroke} strokeWidth="1" />
          {/* Hamstrings */}
          <rect x="37" y="102" width="16" height="24" rx="6" fill={fillFor("hamstrings")} stroke={stroke} strokeWidth="1" />
          <rect x="57" y="102" width="16" height="24" rx="6" fill={fillFor("hamstrings")} stroke={stroke} strokeWidth="1" />
          {/* Calves */}
          <rect x="39" y="128" width="12" height="30" rx="5" fill={fillFor("calves")} stroke={stroke} strokeWidth="1" />
          <rect x="59" y="128" width="12" height="30" rx="5" fill={fillFor("calves")} stroke={stroke} strokeWidth="1" />
        </svg>
      </div>
    </div>
  );
}

export function ExerciseHowToSheet({
  exercise,
  open,
  onClose,
}: {
  exercise: Exercise | null;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet open={open && Boolean(exercise)} onClose={onClose} title={exercise?.name ?? "How to"} sidePanel>
      {exercise && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <ExerciseFigure pose={exercise.pose} primaryMuscles={exercise.primaryMuscles} size={116} />
            <div style={{ flex: "1 1 160px", display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Chip color="#5802ae">{exercise.equipment}</Chip>
                <Chip color="#4a4a4a">{exercise.difficulty}</Chip>
                <Chip color="#4a4a4a">{exercise.movementPattern}</Chip>
              </div>
              <div style={F.sub}>
                Primary: <strong style={{ color: "var(--fc-text)" }}>{exercise.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(", ")}</strong>
              </div>
              {exercise.secondaryMuscles.length > 0 && (
                <div style={F.sub}>
                  Secondary: {exercise.secondaryMuscles.map((m) => MUSCLE_LABELS[m]).join(", ")}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={F.label}>Form cues</span>
            <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6, ...F.body, fontSize: 15 }}>
              {exercise.cues.map((cue) => <li key={cue}>{cue}</li>)}
            </ol>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={F.label}>Muscles worked</span>
              <span style={{ ...F.data, color: "var(--fc-text-muted)" }}>Purple = primary · Light = secondary</span>
            </div>
            <BodyMuscleMap primary={exercise.primaryMuscles} secondary={exercise.secondaryMuscles} />
          </div>

          <div style={{ background: "var(--fc-surface-2)", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={F.label}>Common mistakes</span>
            <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, ...F.sub, color: "var(--fc-text)" }}>
              {exercise.mistakes.map((m) => <li key={m}>{m}</li>)}
            </ul>
          </div>
        </div>
      )}
    </Sheet>
  );
}