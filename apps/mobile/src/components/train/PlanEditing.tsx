import { t } from "@/lib/i18n";
import { UNIT_LABELS, unitStep } from "@4core/core/tracking";
// Pieces shared by the plan editor and the template editor: a session's exercises, reordered by dragging the handle,
// each opening to steppers for sets, rep range, rest and RIR. The rules live in packages/core/src/plan-editor.ts.
import { exerciseById } from "@4core/core/exercises";
import { exerciseTargetText, LIMITS, stepperBounds, stepperNote, type ExerciseLimits, type ExercisePatch } from "@4core/core/plan-editor";
import type { ExerciseTemplate } from "@4core/core/programmes";
import { amountKind } from "@4core/core/session-minutes";
import { repRange, rirFor, TARGET_EFFORTS, targetEffortOf } from "@4core/core/workout-session";
import { GripVertical, Minus, Plus, Trash2 } from "lucide-react-native";
import { useRef, useState } from "react";
import { Animated, PanResponder, Pressable, View } from "react-native";
import { haptic } from "@/lib/haptics";
import { Chip, fixed, radius, space, useColours, Text } from "@/ui";
import { locale } from "@4core/core/i18n";

type ListProps = {
  exercises: ExerciseTemplate[];
  onMove: (from: number, to: number) => void;
  onPatch: (index: number, patch: ExercisePatch) => void;
  onRemove: (index: number) => void;
  /** Tells the screen to stop scrolling while a row is dragged. */
  onDragging?: (dragging: boolean) => void;
  /** The steppers' limits for an exercise (the plan editor's under-18 limits). LIMITS when not given. */
  limitsFor?: (e: ExerciseTemplate) => ExerciseLimits;
};

/** A session's exercises. Drag the handle to reorder; screen readers get Move up and Move down actions. */
export function ExerciseList({ exercises, onMove, onPatch, onRemove, onDragging, limitsFor }: ListProps) {
  const heights = useRef<number[]>([]);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const dy = useRef(new Animated.Value(0)).current;

  const targetFor = (from: number, offset: number) => {
    const h = heights.current;
    let to = from;
    let moved = offset;
    if (offset > 0) {
      while (to < exercises.length - 1 && moved > (h[to + 1] ?? 60) / 2) {
        moved -= h[to + 1] ?? 60;
        to++;
      }
    } else {
      while (to > 0 && -moved > (h[to - 1] ?? 60) / 2) {
        moved += h[to - 1] ?? 60;
        to--;
      }
    }
    return to;
  };

  const responder = (index: number) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        haptic.selection();
        setOpen(null);
        dy.setValue(0);
        setDrag({ from: index, to: index });
        onDragging?.(true);
      },
      onPanResponderMove: (_e, g) => {
        dy.setValue(g.dy);
        const to = targetFor(index, g.dy);
        setDrag((d) => (d && d.to !== to ? (haptic.selection(), { from: index, to }) : d));
      },
      onPanResponderRelease: (_e, g) => {
        const to = targetFor(index, g.dy);
        dy.setValue(0);
        setDrag(null);
        onDragging?.(false);
        if (to !== index) onMove(index, to);
      },
      onPanResponderTerminate: () => {
        dy.setValue(0);
        setDrag(null);
        onDragging?.(false);
      },
    });

  return (
    <View style={{ gap: space.sm }}>
      {exercises.map((e, i) => (
        <View key={`${e.id}-${i}`} onLayout={(ev) => (heights.current[i] = ev.nativeEvent.layout.height + space.sm)}>
          <ExerciseRow
            e={e}
            limits={limitsFor?.(e) ?? LIMITS}
            index={i}
            count={exercises.length}
            open={open === i}
            onToggle={() => setOpen(open === i ? null : i)}
            dragging={drag?.from === i}
            dropHere={drag !== null && drag.to === i && drag.from !== i ? (drag.to > drag.from ? "below" : "above") : null}
            translate={drag?.from === i ? dy : null}
            handle={responder(i).panHandlers}
            onMove={onMove}
            onPatch={(p) => onPatch(i, p)}
            onRemove={() => onRemove(i)}
          />
        </View>
      ))}
    </View>
  );
}

type RowProps = {
  e: ExerciseTemplate;
  limits: ExerciseLimits;
  index: number;
  count: number;
  open: boolean;
  onToggle: () => void;
  dragging: boolean;
  dropHere: "above" | "below" | null;
  translate: Animated.Value | null;
  handle: object;
  onMove: (from: number, to: number) => void;
  onPatch: (p: ExercisePatch) => void;
  onRemove: () => void;
};

function ExerciseRow({ e, limits, index, count, open, onToggle, dragging, dropHere, translate, handle, onMove, onPatch, onRemove }: RowProps) {
  const c = useColours();
  const [lo, hi] = repRange(e.reps);
  const rir = rirFor(e.targetRpe) ?? 2;
  const effort = targetEffortOf(e);
  const unit = exerciseById(e.id)?.unit;
  // A hold or cardio with no unit (a plank’s “30-45 sec”) counts seconds, not reps.
  const amount = unit ? UNIT_LABELS[unit] : t(amountKind(e.id) === "seconds" ? "train:workoutSession.inputs.seconds" : "train:workoutSession.inputs.reps");
  const repStep = unit ? unitStep(unit) : 1;
  const b = stepperBounds(e, limits);
  const actions = [
    ...(index > 0 ? [{ name: "moveUp", label: t("screens:train.planEditing.moveUp") }] : []),
    ...(index < count - 1 ? [{ name: "moveDown", label: t("screens:train.planEditing.moveDown") }] : []),
  ];
  return (
    <Animated.View
      style={{
        transform: translate ? [{ translateY: translate }] : [],
        zIndex: dragging ? 10 : 0,
        borderRadius: radius.inner,
        backgroundColor: c.surface2,
        borderTopWidth: dropHere === "above" ? 3 : 0,
        borderBottomWidth: dropHere === "below" ? 3 : 0,
        borderColor: c.accentMark,
        shadowColor: fixed.black,
        shadowOpacity: dragging ? 0.25 : 0,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View
          {...handle}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t("screens:train.planEditing.reorder", { name: e.name })}
          accessibilityHint={t("screens:train.planEditing.dragUpOrDown")}
          accessibilityActions={actions}
          onAccessibilityAction={(ev) => onMove(index, ev.nativeEvent.actionName === "moveUp" ? index - 1 : index + 1)}
          style={{ width: 44, alignSelf: "stretch", alignItems: "center", justifyContent: "center" }}
        >
          <GripVertical size={20} color={c.textMuted} />
        </View>
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`${e.name}, ${exerciseTargetText(e)}`}
          accessibilityHint={open ? t("screens:train.planEditing.hidesTheTargets") : t("screens:train.planEditing.editsTheTargets")}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, paddingVertical: space.md, paddingEnd: space.md, gap: 2, opacity: pressed ? 0.7 : 1 })}
        >
          <Text variant="bodyStrong">{e.name}</Text>
          <Text variant="caption" tone="muted">{exerciseTargetText(e)}</Text>
        </Pressable>
      </View>
      {open ? (
        <View style={{ paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm }}>
          <MiniStepper label={t("screens:train.planEditing.sets")} value={e.sets} step={1} min={b.sets[0]} max={b.sets[1]} onChange={(v) => onPatch({ sets: v })} />
          <MiniStepper label={t("screens:train.planEditing.from", { amount })} value={lo} step={repStep} min={b.reps[0]} max={b.reps[1]} onChange={(v) => onPatch({ repsLow: v })} />
          <FloorNote text={stepperNote("reps", lo, b)} />
          <MiniStepper label={t("screens:train.planEditing.to", { amount })} value={hi} step={repStep} min={b.reps[0]} max={b.reps[1]} onChange={(v) => onPatch({ repsHigh: v })} />
          <MiniStepper label={t("screens:train.planEditing.rest")} less value={e.restSec} step={15} min={b.restSec[0]} max={b.restSec[1]} unit="s" onChange={(v) => onPatch({ restSec: v })} />
          {effort === null ? (
            <>
              <MiniStepper label={t("screens:train.planEditing.repsInReserve")} value={rir} step={1} min={b.rir[0]} max={b.rir[1]} onChange={(v) => onPatch({ rir: v })} />
              <FloorNote text={stepperNote("rir", rir, b)} />
            </>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel={t("screens:train.planEditing.effort")}>
              <Text>{t("screens:train.planEditing.effort")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {TARGET_EFFORTS.map((x) => <Chip key={x.label} label={x.label} selected={x.label === effort} onPress={() => { haptic.selection(); onPatch({ rir: rirFor(x.rpe)! }); }} />)}
              </View>
            </View>
          )}
          <Pressable
            onPress={onRemove}
            accessibilityRole="button"
            accessibilityLabel={t("screens:train.planEditing.remove", { name: e.name })}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start", paddingVertical: space.sm, opacity: pressed ? 0.6 : 1 })}
          >
            <Trash2 size={16} color={c.danger} />
            <Text variant="bodyStrong" style={{ color: c.danger }}>{t("screens:train.planEditing.remove2")}</Text>
          </Pressable>
        </View>
      ) : null}
    </Animated.View>
  );
}

/** A label with minus and plus. Wraps under the label at large text sizes. */
/** Why a stepper stopped at an under-18 floor (stepperNote in core): one quiet line under it, or nothing. */
function FloorNote({ text }: { text: string | null }) {
  return text ? <Text variant="caption" tone="muted">{text}</Text> : null;
}

/** `less` for an amount not counted (rest): “Less rest”. Otherwise “Fewer sets”, “Fewer reps, from”. */
export function MiniStepper({ label, value, step, min, max, unit, less = false, onChange }: { label: string; value: number; step: number; min: number; max: number; unit?: string; less?: boolean; onChange: (v: number) => void }) {
  const c = useColours();
  const set = (v: number) => {
    const next = Math.min(max, Math.max(min, v));
    if (next !== value) {
      haptic.selection();
      onChange(next);
    }
  };
  const btn = (dir: -1 | 1) => (
    <Pressable
      onPress={() => set(value + dir * step)}
      disabled={dir < 0 ? value <= min : value >= max}
      accessibilityRole="button"
      accessibilityLabel={t(dir > 0 ? "screens:train.planEditing.more" : less ? "screens:train.planEditing.less" : "screens:train.planEditing.fewer", { what: label.toLowerCase() })}
      hitSlop={4}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, opacity: pressed ? 0.7 : (dir < 0 ? value <= min : value >= max) ? 0.4 : 1 })}
    >
      {dir < 0 ? <Minus size={18} color={c.text} /> : <Plus size={18} color={c.text} />}
    </Pressable>
  );
  return (
    <View
      accessible={false}
      style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space.md, rowGap: space.xs }}
    >
      <Text style={{ flexShrink: 1 }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        {btn(-1)}
        <Text variant="data" style={{ minWidth: 64, textAlign: "center" }} accessibilityLabel={t(unit ? "screens:train.planEditing.secondsSpoken" : "screens:train.planEditing.valueSpoken", { label, value })}>
          {value.toLocaleString(locale())}
          {unit ? ` ${unit}` : ""}
        </Text>
        {btn(1)}
      </View>
    </View>
  );
}
