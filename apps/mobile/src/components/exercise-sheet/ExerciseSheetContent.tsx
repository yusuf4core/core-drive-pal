// What the exercise sheet shows, top to bottom: the figure (only when one is approved), the name with its equipment and
// difficulty (and in a workout a Swap control that scrolls to the Swap list), the muscles worked on a small map, the
// instruction sections, your history, and the alternatives (Swap in a workout). Everything
// comes in as props, worked out in core (exercise-sheet.ts, exercise-sheet-view.ts): it reads no data and opens nothing
// itself, so the sheet, the exercise page and the development preview all draw this one view. Imports the design
// system's files one by one, not "@/ui", so a component test can draw it (tests/README.md).
import type { ExerciseHistory, ExerciseSheet, SheetAlternative } from "@4core/core/exercise-sheet";
import { sheetMeta, sheetSections, sheetWords, swapNote, type SheetFigure as Figure, type SheetMuscles, type SheetSection } from "@4core/core/exercise-sheet-view";
import { ArrowDown } from "lucide-react-native";
import { useRef, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { MuscleBody } from "@/components/progress/MuscleBody";
import { Button } from "@/ui/Button";
import { DotLine } from "@/ui/DotLine";
import { ChevronLeft, ChevronRight } from "@/ui/icons";
import { Text } from "@/ui/Text";
import { useColours } from "@/ui/theme";
import { radius, space, touch } from "@/ui/tokens";
import { SheetFigure } from "./SheetFigure";

export type ExerciseSheetContentProps = {
  sheet: ExerciseSheet;
  history: ExerciseHistory;
  /** The estimated one-rep max, formatted in the member's units. Null under 18 (core never gives one) and when there is none. */
  oneRepMaxText: string | null;
  figure: Figure;
  images: Readonly<Record<string, number>>;
  muscles: SheetMuscles;
  body: "male" | "female";
  /** "swap": in a workout, an alternative replaces this exercise. "browse": an alternative opens its own sheet. */
  mode: "swap" | "browse";
  onAlternative: (alt: SheetAlternative) => void;
  /** Edit and delete for a member's own exercise, outside a workout. */
  ownActions?: ReactNode;
  /** Outside a workout, for a member's own exercise with no cues: Add your own cues (as the exercise page has it). */
  onAddOwnCues?: () => void;
  /** A line above everything, for the development preview only. */
  note?: string;
  /** Outside a workout, after an alternative replaced the exercise: back to the one before (one level). */
  back?: { label: string; hint: string; onPress: () => void };
  /** Scrolls the sheet to a place in its content (the Swap list). */
  scrollToY?: (y: number) => void;
};

export function ExerciseSheetContent({ sheet, history, oneRepMaxText, figure, images, muscles, body, mode, onAlternative, ownActions, onAddOwnCues, note, back, scrollToY }: ExerciseSheetContentProps) {
  const c = useColours();
  const words = sheetWords();
  const meta = sheetMeta(sheet);
  // Where the Swap list starts in the scrolling content, for the Swap control near the top.
  const swapY = useRef(0);
  return (
    <>
      {note ? <Text variant="caption" tone="muted">{note}</Text> : null}

      {back ? (
        <Pressable onPress={back.onPress} accessibilityRole="button" accessibilityLabel={back.label} accessibilityHint={back.hint} style={({ pressed }) => ({ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={18} color={c.accent} />
          <Text variant="label" tone="accent">{back.label}</Text>
        </Pressable>
      ) : null}

      <SheetFigure figure={figure} images={images} />

      <View style={{ gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">{sheet.name}</Text>
        {meta.length ? <DotLine parts={meta} /> : null}
        {mode === "swap" && scrollToY ? (
          <Pressable onPress={() => scrollToY(swapY.current)} accessibilityRole="button" accessibilityLabel={words.swapJump} accessibilityHint={words.swapJumpHint} style={({ pressed }) => ({ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start", opacity: pressed ? 0.6 : 1 })}>
            <Text variant="label" tone="accent">{words.swapJump}</Text>
            <ArrowDown size={16} color={c.accent} />
          </Pressable>
        ) : null}
      </View>

      <Section heading={sheet.headings.musclesWorked}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.lg }}>
          {/* The map is pictures only: one sentence says it all for a screen reader, and the names beside it say it again. */}
          <View accessible accessibilityRole="image" accessibilityLabel={muscles.spoken} style={{ flexDirection: "row", gap: space.xs }}>
            <MuscleBody side="front" gender={body} shades={muscles.shades} scale={0.42} />
            <MuscleBody side="back" gender={body} shades={muscles.shades} scale={0.42} />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 140, minWidth: 0, gap: space.xs }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Text variant="bodyStrong">{muscles.primary}</Text>
            {muscles.secondary ? <Text tone="muted">{muscles.secondary}</Text> : null}
          </View>
        </View>
      </Section>

      {sheetSections(sheet).map((s) => <InstructionSection key={s.kind} section={s} />)}
      {onAddOwnCues && sheet.own && sheet.cues.length === 0 ? (
        <Button label={words.addOwnCues} variant="secondary" onPress={onAddOwnCues} />
      ) : null}

      <HistorySection history={history} oneRepMaxText={oneRepMaxText} />
      {/* PLUS_PROGRESS_INSIGHTS: the place for the Plus progress insights (trend, records, volume), after Your history.
          Empty on purpose and not part of this sheet's work: nothing is drawn here and no space is kept. */}

      <Section heading={mode === "swap" ? sheet.sheetHeadings.swap : sheet.sheetHeadings.alternatives} onY={(y) => { swapY.current = y; }}>
        {mode === "swap" ? <Text variant="caption" tone="muted">{swapNote(sheet.name)}</Text> : null}
        {sheet.alternatives.length === 0 ? <Text tone="muted">{words.noAlternatives}</Text> : null}
        {sheet.alternatives.map((alt) => (
          <Pressable
            key={alt.id}
            onPress={() => onAlternative(alt)}
            accessibilityRole="button"
            accessibilityLabel={mode === "swap" ? alt.swapSpoken : `${alt.name}, ${alt.equipment.label}`}
            accessibilityHint={mode === "swap" ? undefined : words.openAlternativeHint}
            style={({ pressed }) => ({ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.inner, borderCurve: "continuous", backgroundColor: c.surface2, opacity: pressed ? 0.75 : 1 })}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="bodyStrong">{alt.name}</Text>
              <Text variant="caption" tone="muted">{alt.equipment.label}</Text>
            </View>
            {mode === "swap" ? <Text variant="label" tone="accent">{words.swapAction}</Text> : <ChevronRight size={18} color={c.textMuted} />}
          </Pressable>
        ))}
      </Section>

      {ownActions ? <View style={{ gap: space.sm }}>{ownActions}</View> : null}
    </>
  );
}

/** A heading and what is under it. Headings are read as headings, so VoiceOver can jump between sections. */
function Section({ heading, children, onY }: { heading: string; children: ReactNode; onY?: (y: number) => void }) {
  return (
    <View style={{ gap: space.sm }} onLayout={onY ? (e) => onY(e.nativeEvent.layout.y) : undefined}>
      <Text variant="section" tone="muted" accessibilityRole="header">{heading}</Text>
      {children}
    </View>
  );
}

function InstructionSection({ section }: { section: SheetSection }) {
  const c = useColours();
  if (section.kind === "safety") {
    // Read as one stop: "Before you start: ...".
    return (
      <View accessible accessibilityLabel={section.spoken} style={{ backgroundColor: c.surface2, borderRadius: radius.inner, borderCurve: "continuous", padding: space.md, gap: space.xs }}>
        <Text variant="label" tone="muted">{section.heading}</Text>
        <Text>{section.note}</Text>
      </View>
    );
  }
  return (
    <Section heading={section.heading}>
      {section.kind === "cues" && section.note ? <Text variant="caption" tone="muted">{section.note}</Text> : null}
      {section.items.map((item, i) => (
        <View key={item} style={{ flexDirection: "row", gap: space.sm }}>
          {section.kind === "steps" ? <Text variant="label" tone="accent" style={{ minWidth: space.lg }}>{String(i + 1)}</Text> : null}
          <Text tone={section.kind === "mistakes" ? "muted" : "default"} style={{ flex: 1 }}>{item}</Text>
        </View>
      ))}
    </Section>
  );
}

function HistorySection({ history, oneRepMaxText }: { history: ExerciseHistory; oneRepMaxText: string | null }) {
  return (
    <Section heading={history.heading}>
      {history.empty ? <Text tone="muted">{history.empty}</Text> : null}
      {history.today ? <SetList heading={history.today.heading} sets={history.today.sets} /> : null}
      {history.lastSession ? <SetList heading={history.lastSession.heading} sets={history.lastSession.sets} /> : null}
      {history.best ? <Row label={history.best.label} value={history.best.set.text} spoken={history.best.set.spoken} /> : null}
      {history.note ? <Text variant="caption" tone="muted">{history.note}</Text> : null}
      {history.oneRepMax && oneRepMaxText ? (
        <View style={{ gap: space.xxs }}>
          <Row label={history.oneRepMax.label} value={oneRepMaxText} />
          <Text variant="caption" tone="muted">{history.oneRepMax.explain}</Text>
        </View>
      ) : null}
      {history.sessions.count > 0 ? <Text variant="caption" tone="muted">{history.sessions.text}</Text> : null}
    </Section>
  );
}

/** "Today" or "Last session, 8 Dec", then each set as the logger writes it, read in whole words ("·" is never read out). */
function SetList({ heading, sets }: { heading: string; sets: ReadonlyArray<{ text: string; spoken: string }> }) {
  return (
    <View style={{ gap: space.xxs }}>
      <Text variant="label" tone="muted">{heading}</Text>
      {sets.map((s, i) => (
        <Text key={i} variant="data" accessibilityLabel={s.spoken}>{s.text}</Text>
      ))}
    </View>
  );
}

/** A label and its figure, read together. */
function Row({ label, value, spoken }: { label: string; value: string; spoken?: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${spoken ?? value}`} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.sm }}>
      <Text tone="muted">{label}</Text>
      <Text variant="data">{value}</Text>
    </View>
  );
}
