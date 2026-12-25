import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The plan editor screen gets everything that depends on the member's age from one pure call, editorChecks(prog, age)
// in packages/core/src/plan-editor.ts, and Save from saveCheck. Their behaviour is tested in core
// (plan-editor-under-18.test.mjs), including that nothing changes from 18. editorChecks takes the age with no default,
// so dropping it fails the typecheck. These tests pin that the screen uses those results and nothing else: no age of its
// own, no stepper bound of its own and no save that skips saveCheck. The template editor, which is not a plan, keeps the
// steppers' limits from before.
const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");
const edit = src("app/plan/edit.tsx");
const editing = src("components/train/PlanEditing.tsx");

describe("plan editor under-18 wiring", () => {
  it("reads the age from the profile, null until it is read", () => {
    expect(edit).toContain("const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;");
  });

  it("works out every age-dependent result once, from the profile's age", () => {
    expect(edit.match(/editorChecks\(/g)).toHaveLength(1);
    expect(edit).toContain("editorChecks(prog, age, opened)");
    expect(edit).toContain("const errors = checks?.errors ?? [];");
    expect(edit).toContain("const warnings = checks?.warnings ?? [];");
    // No rule called on the side, where an age could be left out.
    expect(edit).not.toMatch(/\b(planErrors|planWarnings|sessionMinutes|sessionTooLong|exerciseLimits|estimateSessionMinutes)\(/);
  });

  it("compares Worth a look with the plan as it opened, kept with the draft", () => {
    expect(edit).toContain('const opened = draft?.kind === "plan" ? draft.opened : null;');
    expect(edit).toContain("{warnings.map((w) => <Text key={w}>{w}</Text>)}");
    const draft = src("lib/plan-draft.ts");
    expect(draft).toContain("draft = { ...next, opened: next.programme, dirty: false } as Draft;");
    expect(draft).not.toMatch(/opened: (?!next\.programme|Programme)/);
  });

  it("gives each session card the same checks, for its time, its colour and its steppers", () => {
    expect(edit).toContain("<DayCard key={day.id} day={day} checks={checks} ");
    expect(edit).not.toMatch(/<DayCard[^>]*\bage=/);
    expect(edit).toContain("const time = checks.session(day);");
    expect(edit).toContain('tone={time.tooLong ? "danger" : "muted"}');
    // The line says “over 60” in words too, not in red alone.
    expect(edit).toContain('{day.exercises.length ? time.caption : ""}');
    expect(edit).toContain("limitsFor={checks.limits}");
  });

  it("saves only when saveCheck says so: a reason to fix stops it, and an unknown age waits for the profile", () => {
    const submit = edit.slice(edit.indexOf("const submit = () => {"), edit.indexOf("const cancel = () => {"));
    expect(submit).toContain("const next = saveCheck(checks);");
    expect(submit).toMatch(/if \(next === "fix"\) \{[\s\S]*?return haptic\.warning\(\);\s*\}/);
    expect(submit).toMatch(/if \(next === "wait"\) \{\s*void profile\.refetch\(\);\s*return toast\(tx\("plan:planEditor\.oneMomentTryAgain"\)\);\s*\}/);
    // The save call comes after both checks.
    expect(submit.indexOf("save.mutate(")).toBeGreaterThan(submit.indexOf('if (next === "wait")'));
    expect(submit).not.toMatch(/errors\.length/);
  });

  it("a stopped Save brings the reasons into view and takes a screen reader to them", () => {
    const submit = edit.slice(edit.indexOf("const submit = () => {"), edit.indexOf("const cancel = () => {"));
    expect(submit).toMatch(/if \(next === "fix"\) \{\s*setStopped\([\s\S]*?\);\s*if \(showReasons\) toReasons\(\);\s*else scrollWhenShown\.current = true;\s*return haptic\.warning\(\);\s*\}/);
    // The scroll to the card waits until a newly shown card is laid out (review 7), without animation under Reduce Motion.
    expect(edit).toContain("const toReasons = () => scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });");
    expect(edit).toContain("if (!scrollWhenShown.current || !showReasons) return; scrollWhenShown.current = false; toReasons(); }}>");
    expect(edit).toContain("<KeyboardScroll ref={scrollRef} ");
    expect(edit).toContain("useAnnounce(stopped?.words, { attempt: stopped?.n, field: reasonsRef })");
    expect(edit).toContain("<View ref={reasonsRef} accessible style={{ minHeight: slotMinHeight(card, settled, slotMin) }} onLayout=");
    expect(edit).toContain("{spoken}");
  });

  it("one place at the top: Before you save, Ready to save, Before you save again, same place and height until the next Save (round 8)", () => {
    expect(edit).toContain("const card = checks ? topCard(checks, tried, held !== null) : null;");
    expect(edit).toContain("const ready = card === \"ready\" && held && checks ? readyToSave(held, checks) : null;");
    // Both lines are in one view, which keeps the tallest height it has had (UX: the form moved up 118 pt).
    expect(edit).toContain("setSlotMin((m) => nextSlotMin(m, h, fitCard));");
    expect(edit).toContain("backgroundColor: c.dangerBg, minHeight: slotMin }}");
    // Ready to save is only as tall as its words (round 9), and so is the place around it (round 10): no empty band.
    expect(edit).toContain("const fitCard = fitted(card, settled);");
    // It closes only once the place is scrolled out of sight, never under the member's finger.
    expect(edit).toContain("if (settlesNow(card, settled, y, slotBottom.current)) setSettled(true);");
    expect(edit).toContain('onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}');
    expect(edit).toContain("<View ref={reasonsRef} accessible style={{ minHeight: slotMinHeight(card, settled, slotMin) }}");
    expect(edit).toContain("<Card style={{ gap: space.xs }}>");
    // Let go only by a Save that goes ahead: after both checks, before the save call.
    const submit = edit.slice(edit.indexOf("const submit = () => {"), edit.indexOf("const cancel = () => {"));
    expect(submit.indexOf("setHeld(null);")).toBeGreaterThan(submit.indexOf('if (next === "wait")'));
    expect(submit.indexOf("setHeld(null);")).toBeLessThan(submit.indexOf("save.mutate("));
    expect(submit).toContain("setSlotMin(0);");
    // No new motion: it simply takes the card's place.
    const slot = edit.slice(edit.indexOf("{card ? ("), edit.indexOf("{prog.days.map("));
    expect(slot).not.toMatch(/Animated|withTiming|LayoutAnimation/);
  });

  it("Ready to save is said once on both platforms, through SpokenCue, never as a second live region (round 8)", () => {
    expect(edit).toContain("<SpokenCue cue={readyCue} />");
    expect(edit).toContain("if (readyWords) setReadyCue((last) => ({ text: readyWords, id: (last?.id ?? 0) + 1 }));");
    expect(edit).toContain("}, [readyWords]);");
    const slot = edit.slice(edit.indexOf("{card ? ("), edit.indexOf("{prog.days.map("));
    expect(slot).not.toContain("accessibilityLiveRegion");
  });

  it("shows the reasons when reasonsShown says so: on open under 18 with a limit broken, else after Save", () => {
    expect(edit).toContain('const showReasons = card === "reasons";');
    expect(edit).toContain("{showReasons ? (");
    expect(edit).not.toContain("tried && errors.length");
  });

  it("keeps Before you save steady: from a stopped Save until nothing stops Save, then not until the next Save (review 5)", () => {
    expect(edit).toContain("if (tried && checks && !stillTried(tried, checks)) setTried(false);");
    // Only Save sets it; the reset above is the only other place it changes.
    expect(edit.match(/setTried\(true\)/g)?.length).toBe(1);
    expect(edit.match(/setTried\(/g)?.length).toBe(2);
    // When the card closes, the rows in view stay put (UX re-check: they jumped about 340 pt). From round 11 the scroll
    // view holds the first day from FIRST_DAY_INDEX, so the place growing while in view moves nothing below it either.
    expect(edit).toContain("<KeyboardScroll ref={scrollRef} scrollEnabled={scroll} maintainVisibleContentPosition={{ minIndexForVisible: FIRST_DAY_INDEX }}");
    // The keyboard scroll view sets its own event rate (code confirmation, round 10).
    expect(edit).not.toContain("scrollEventThrottle");
    // Everything above the days is one view that is never flattened, so the first day is child FIRST_DAY_INDEX.
    const body = edit.slice(edit.indexOf("<KeyboardScroll ref={scrollRef}"), edit.indexOf("{prog.days.map("));
    const open = "paddingBottom: space.huge + insets.bottom }}>";
    const top = body.slice(body.indexOf(open) + open.length);
    expect(top).toContain('<View collapsable={false} style={{ gap: space.lg }} onLayout={(e) => { slotBottom.current = e.nativeEvent.layout.y + e.nativeEvent.layout.height; }}>');
    // The first child is that view, and it closes right before the days.
    expect(top.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").trimStart().startsWith("<View collapsable={false}")).toBe(true);
    expect(top.trimEnd().endsWith("</View>")).toBe(true);
  });

  it("sets every stepper's bounds from stepperBounds, with no number of its own", () => {
    expect(editing).toContain("limits={limitsFor?.(e) ?? LIMITS}");
    expect(editing).toContain("const b = stepperBounds(e, limits);");
    const row = editing.slice(editing.indexOf("function ExerciseRow("), editing.indexOf("export function MiniStepper("));
    const steppers = row.match(/<MiniStepper [\s\S]*?\/>/g) ?? [];
    expect(steppers).toHaveLength(5);
    for (const s of steppers) expect(s).toMatch(/min=\{b\.(sets|reps|restSec|rir)\[0\]\} max=\{b\.\1\[1\]\}/);
  });

  it("says why the reps From and reps in reserve steppers stopped, under each", () => {
    expect(editing).toContain('<FloorNote text={stepperNote("reps", lo, b)} />');
    expect(editing).toContain('<FloorNote text={stepperNote("rir", rir, b)} />');
  });

  it("the limit line, “That fits now” and the stepper labels come from core and the language files (round 9)", () => {
    // One quiet line from youthLimitLine, which is null from 18 (tested in core): no age check of the screen's own.
    expect(edit).toContain("const youthLine = youthLimitLine(age);");
    expect(edit).toContain('{youthLine ? <Text variant="caption" tone="muted">{youthLine}</Text> : null}');
    expect(edit).toContain("const fits = fitsNow(was, time);");
    expect(edit).toContain("setFitAt(fits ? items : null);");
    // Said once through SpokenCue so VoiceOver hears it (round 10); not while Ready to save, whose cue says it, and the
    // note is a live region only for a reason, so it is never said twice.
    expect(edit).toContain("if (fits) onFits();");
    expect(edit).toContain('if (card !== "ready") setFitCue(');
    expect(edit).toContain("<SpokenCue cue={fitCue} />");
    expect(edit).toContain('accessibilityLiveRegion={time.note ? "polite" : "none"}');
    // “Fewer sets”, never “Less sets”; only rest is “Less rest”. A plank's amount is seconds, not reps.
    expect(editing).toContain('"screens:train.planEditing.fewer"');
    expect(editing).toContain('label={t("screens:train.planEditing.rest")} less ');
    expect(editing.match(/\} less /g)?.length).toBe(1);
    expect(editing).toContain('amountKind(e.id) === "seconds" ? "train:workoutSession.inputs.seconds"');
  });

  it("leaves the template editor on the limits from before", () => {
    expect(src("app/templates/[id].tsx")).not.toContain("limitsFor");
  });
});
