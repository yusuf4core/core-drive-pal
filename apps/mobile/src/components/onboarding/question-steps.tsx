// The onboarding questions that write nothing themselves: the birthday, experience, body and best lifts steps.
// The development preview (app/dev/onboarding.tsx) draws these, so this file reaches no setting, account or other app;
// the units switches write through the `units` they are given. steps-plain.tsx exports them with the rest. Onboarding in
// plain words (FEATURES.onboardingPlainWords) only: main's own steps are in steps.tsx.
import { t as tx } from "@/lib/i18n";
import { ACTIVITY_OPTIONS, activityNote, bodyStatsOnUnitsChange, continueHint, continueNote, DOB_DIGITS, dobDropped, dobFromEvent, dobKeyIgnored, dobOldText, dobProblem, dobReadBack, dobText, EQUIPMENT_OPTIONS_PLAIN, stepQuestions, EXPERIENCE_OPTIONS_PLAIN, SEX_OPTIONS, type BodyStatsUnits, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { INJURIES, INJURY_LABELS } from "@4core/core/plan-engine";
import { BODY_RESPONSE_QUESTION, BODY_RESPONSES_PLAIN } from "@4core/core/body-response";
import { BodyResponseHeading } from "@/components/BodyResponseInfo";
import { useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, Platform, useWindowDimensions, View, type TextInput } from "react-native";
import { BestLiftsForm } from "@/components/progress/BestLiftsForm";
import { knownLiftsFromForm } from "@4core/core/muscle-map";
import { bestLiftMinRepsForAge, bestLiftsYouthNote, checkBestLiftsForAge, onboardingLiftsAge } from "@4core/core/under-18-rules";
import { Button, Chip, firstError, isAccessibilityTextSize, SegmentedControl, space, Text, useFieldChain, type Chained } from "@/ui";
import { cmToFtIn, ftInToCm, weightToKg, weightValue, type Units } from "@4core/core/units";
import { BigField, CheckRow, ContinueFooter, ErrorStrip, FieldError, StepFrame, type Frame, InfoNote, LinkButton, OptionCard, PillRow, SectionLabel, Sub, Title } from "./parts";

type Update = (changes: Partial<OnboardingAnswers> | ((a: OnboardingAnswers) => Partial<OnboardingAnswers>)) => void;

export function BirthdayStep({ frame, a, update, error, attempt, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; error: string; attempt?: number; onNext: () => void; canGo: boolean }) {
  // One box for all 8 digits, shown as 14/03/1990 (typeDob in core): typing never has to move between boxes, so no
  // digit can be lost, and a whole date can be pasted. Tapping it selects what is there, to type it again.
  const field = useFieldChain(1, () => canGo && onNext(), "next");
  const problem = dobProblem(a.dob);
  const readBack = dobReadBack(a.dob);
  const hint = continueHint("birthday", a);
  // When the box keeps different digits from those typed (the digits after a middle edit dropped, or a key refused),
  // the cursor goes to the end, so the next key types on from there. It is let go as soon as the member moves it.
  // Typing at the end is left alone, so fast typing never meets a cursor being set.
  const [cursor, setCursor] = useState<{ start: number; end: number } | undefined>(undefined);
  // A fast second key can land on the box's old text before it is redrawn (dobFromEvent in core). So the text the last
  // event carried, and the birthday it gave, are kept here: the last render may not have caught up yet.
  // Kept only briefly (dobOldText): a selection replaced or a paste later on is read on the text shown.
  const lastChange = useRef<{ text: string; at: number } | null>(null);
  const latest = useRef(a.dob);
  latest.current = a.dob;
  const box = useRef<ComponentRef<typeof TextInput> | null>(null);
  // The chain's ref, and the box kept here too, to put the cursor back after an ignored key.
  const fromChain = field(0);
  const chained: Chained = {
    ...fromChain,
    ref: (input) => {
      fromChain.ref(input);
      box.current = input;
    },
  };
  const type = (typed: string) => {
    const now = Date.now();
    const old = dobOldText(lastChange.current, now);
    const ignored = dobKeyIgnored(latest.current, old, typed);
    const next = dobFromEvent(latest.current, old, typed);
    lastChange.current = { text: typed, at: now };
    latest.current = next;
    const shown = dobText(next);
    const changed = shown.replace(/\D/g, "") !== typed.replace(/\D/g, "").slice(0, DOB_DIGITS);
    setCursor(changed ? { start: shown.length, end: shown.length } : undefined);
    // An ignored key keeps the text the same, so the selection above may not be sent again, while the key itself moved
    // the native cursor. Put it at the end once the box is redrawn, unless another key has come in since. Only a key on
    // the old text is ever ignored: a deliberate edit on the box as shown is read as usual and keeps its cursor.
    if (ignored) {
      requestAnimationFrame(() => {
        if (latest.current === next) box.current?.setSelection(shown.length, shown.length);
      });
    }
    // Only when digits were dropped by an edit in the middle (dobDropped, never for a 0 added to a one-digit day or
    // month): VoiceOver says what the box still needs. iOS ignores the hint's live region; Android reads it there.
    const spoken = dobDropped(next, typed) && Platform.OS === "ios" ? continueHint("birthday", { ...a, dob: next }) : null;
    if (spoken) AccessibilityInfo.announceForAccessibility(spoken);
    update({ dob: next });
  };
  return (
    <StepFrame {...frame} numberPad footer={<ContinueFooter onPress={onNext} disabled={!canGo} hint={null} />}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{tx("screens:onboarding.steps.whenSYourBirthday")}</Title>
          <Sub>{tx("screens:onboarding.steps.soWeKeepYourPlan")}</Sub>
        </View>
        <View style={{ gap: space.sm }}>
          <BigField
            {...chained}
            label={tx("screens:onboarding.steps.dayMonthYear")}
            accessibilityLabel={tx("screens:onboarding.steps.birthdayField")}
            value={dobText(a.dob)}
            onChangeText={type}
            selection={cursor}
            onSelectionChange={(e) => {
              if (cursor && e.nativeEvent.selection.start !== cursor.start) setCursor(undefined);
            }}
            placeholder={tx("screens:onboarding.steps.birthdayPlaceholder")}
            keyboardType="number-pad"
            autoFocus={!dobText(a.dob)}
            selectTextOnFocus
            error={problem ?? !!error}
          />
          {problem ? <FieldError>{problem}</FieldError> : null}
          {/* The date in words (“2 November 1990”), so 21 for 2 then 1, or 03 for 04, is seen before Continue. Then what
              is still missing. Both sit under the box, not by Continue, which the number pad covers on small phones. */}
          {readBack ? <Text variant="bodyStrong" accessibilityLiveRegion="polite">{readBack}</Text> : null}
          {!problem && hint ? <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">{hint}</Text> : null}
        </View>
        {error ? <ErrorStrip attempt={attempt}>{error}</ErrorStrip> : null}
        {/* While a date mistake shows, the note makes way for it, so Continue does not move down under the number
            pad’s floating Next key. */}
        {problem ? null : <InfoNote>{tx("screens:onboarding.steps.under18SocialAndOffers")}</InfoNote>}
      </>
    </StepFrame>
  );
}

export function ExperienceStep({ frame, a, update, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void; canGo: boolean }) {
  return (
    <StepFrame {...frame} footer={<ContinueFooter onPress={onNext} disabled={!canGo} hint={continueHint("experience", a, { canSkip: !!frame.onSkip })} note={continueNote("experience", a)} />}>
      <>
        <Title>{tx("screens:onboarding.steps.howLongHaveYouTrained")}</Title>
        <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
          {EXPERIENCE_OPTIONS_PLAIN.map((o) => (
            <OptionCard key={o.id} label={o.label} desc={o.desc} selected={a.experience === o.id} onPress={() => update({ experience: o.id })} />
          ))}
        </View>
        {/* Chips, not rows: all three questions are needed to continue, so the last one stays near the top. */}
        <View style={{ gap: 10 }}>
          <SectionLabel>{tx("screens:onboarding.steps.whatCanYouTrainWith")}</SectionLabel>
          <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.equipmentSub")}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={tx("screens:onboarding.steps.whatCanYouTrainWith")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {EQUIPMENT_OPTIONS_PLAIN.map((o) => (
              <Chip key={o.id} label={o.label} selected={a.equipment === o.id} onPress={() => update({ equipment: o.id })} />
            ))}
          </View>
        </View>
        <InjuryQuestion a={a} update={update} />
      </>
    </StepFrame>
  );
}

/** “Any injuries or pain?” No or Yes. Where it hurts only after Yes, and that can wait for Fine-tune your plan. */
function InjuryQuestion({ a, update }: { a: OnboardingAnswers; update: Update }) {
  const toggle = (i: (typeof INJURIES)[number]) => update((x) => ({ injuries: x.injuries.includes(i) ? x.injuries.filter((y) => y !== i) : [...x.injuries, i] }));
  return (
    <View style={{ gap: 10 }}>
      <SectionLabel>{tx("screens:onboarding.steps.anyInjuriesOrPain")}</SectionLabel>
      <SegmentedControl
        role="choice"
        accessibilityLabel={tx("screens:onboarding.steps.anyInjuriesOrPain")}
        options={[{ value: "no", label: tx("screens:onboarding.steps.no") }, { value: "yes", label: tx("screens:onboarding.steps.yes") }]}
        value={a.injuryAnswer}
        onChange={(injuryAnswer) => update({ injuryAnswer, ...(injuryAnswer === "no" ? { injuries: [] } : {}) })}
      />
      {a.injuryAnswer === "yes" ? (
        <>
          <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.pickAnyThatHurtWhenPlain")}</Text>
          <View accessibilityLabel={tx("screens:onboarding.steps.whereDoesItHurt")} style={{ gap: 10 }}>
            {INJURIES.map((i) => (
              <CheckRow key={i} label={INJURY_LABELS[i]} checked={a.injuries.includes(i)} onChange={() => toggle(i)} />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

/**
 * The height and weight units the step shows, and how a switch changes them: the app's own setting in onboarding and
 * Plan answers (useAppUnits), or this screen's state alone in the development preview, which then writes nothing.
 */
export type LocalUnits = { value: Pick<Units, "height" | "weight">; set: (change: Partial<Pick<Units, "height" | "weight">>) => void };

/** `onNext` gets the units the member typed in, so a mistake is said in them (checkBodyStats in core). */
export function BodyStep({ frame, a, update, errors, attempt, onNext, canGo, units: unitsControl }: { frame: Frame; a: OnboardingAnswers; update: Update; errors: Partial<Record<"sex" | "heightCm" | "weightKg", string>>; attempt?: number; onNext: (units: BodyStatsUnits) => void; canGo: boolean; units: LocalUnits }) {
  // Sex comes first on screen, then height and weight: only the first error is said on Next.
  const first = firstError([errors.sex, errors.heightCm || errors.weightKg]);
  const decimal = (t: string) => t.replace(",", ".").replace(/[^\d.]/g, "");
  // The app's own units (Profile > Units and formats, from the phone's region: unitsForRegion in core), so onboarding
  // and the rest of the app always agree. The two switches above the boxes change them for the whole app, except in
  // the development preview, whose `units` are its own state, so nothing is saved.
  const units = unitsControl.value;
  const saveUnits = (change: Partial<Pick<Units, "height" | "weight">>) => unitsControl.set(change);
  const shows = stepQuestions("body", a);
  // Imperial entries are typed here and saved in metric, as the answers always are.
  const ftInOf = (cm: string) => (cm ? cmToFtIn(Number(cm)) : null);
  const startFtIn = ftInOf(a.heightCm);
  const [ft, setFt] = useState(startFtIn ? String(startFtIn.ft) : "");
  const [inch, setInch] = useState(startFtIn ? String(startFtIn.in) : "");
  const [lb, setLb] = useState(a.weightKg ? String(weightValue(Number(a.weightKg), "lb", 0)) : "");
  const setHeight = (f: string, i: string) => {
    setFt(f);
    setInch(i);
    update({ heightCm: f ? String(Math.round(ftInToCm(Number(f), Number(i || 0)))) : "" });
  };
  // The other boxes show what was typed already, so nothing is lost on a switch.
  // A value that is wrong in the units it was typed in is cleared, never converted (bodyStatsOnUnitsChange), and the
  // update clears the red lines that spoke of the old units.
  const kept = () => bodyStatsOnUnitsChange(a, { height: units.height, weight: units.weight, ftIn: { ft, in: inch } });
  const switchHeight = (height: "cm" | "ft-in") => {
    if (height === units.height) return;
    const stats = kept();
    const h = ftInOf(stats.heightCm);
    setFt(h ? String(h.ft) : "");
    setInch(h ? String(h.in) : "");
    setLb(stats.weightKg ? String(weightValue(Number(stats.weightKg), "lb", 0)) : "");
    update(stats);
    saveUnits({ height });
  };
  const switchWeight = (weight: "kg" | "lb") => {
    if (weight === units.weight) return;
    const stats = kept();
    const h = ftInOf(stats.heightCm);
    setFt(h ? String(h.ft) : "");
    setInch(h ? String(h.in) : "");
    setLb(stats.weightKg ? String(weightValue(Number(stats.weightKg), "lb", 0)) : "");
    update(stats);
    saveUnits({ weight });
  };
  // Height (one box, or feet and inches), then weight. Return on the weight only closes the keyboard: there are
  // more questions under it.
  const imperial = units.height === "ft-in";
  const field = useFieldChain(imperial ? 3 : 2, () => undefined, "done");
  const w = imperial ? 2 : 1;
  const next = () => onNext({ height: units.height, weight: units.weight, ftIn: { ft, in: inch } });
  // At the accessibility text sizes the two unit switches stack, so “ft and in” has room in its pill.
  const stackUnits = isAccessibilityTextSize(useWindowDimensions().fontScale);
  return (
    <StepFrame {...frame} numberPad footer={<ContinueFooter onPress={next} disabled={!canGo} hint={continueHint("body", a, { canSkip: !!frame.onSkip })} />}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{tx("screens:onboarding.steps.aboutYou")}</Title>
          <Sub>{tx("screens:onboarding.steps.setsYourEnergyProteinAndPlain")}</Sub>
        </View>
        <View style={{ gap: space.sm }}>
          <SectionLabel>{tx("screens:onboarding.steps.sex")}</SectionLabel>
          <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.sexSub")}</Text>
          <SegmentedControl
            role="choice"
            accessibilityLabel={tx("screens:onboarding.steps.sex")}
            options={SEX_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
            value={a.sex}
            onChange={(sex) => update({ sex })}
          />
          {errors.sex ? <FieldError attempt={attempt}>{errors.sex}</FieldError> : null}
        </View>
        <View style={{ gap: space.xs }}>
          <Text variant="label" tone="muted">{tx("screens:onboarding.steps.units")}</Text>
          <View style={{ flexDirection: stackUnits ? "column" : "row", gap: space.sm }}>
            <View style={{ flex: stackUnits ? undefined : 1 }}>
              <SegmentedControl
                role="choice"
                accessibilityLabel={tx("screens:onboarding.steps.heightUnits")}
                options={[{ value: "cm", label: tx("screens:onboarding.steps.unitCm") }, { value: "ft-in", label: tx("screens:onboarding.steps.unitFtIn") }]}
                value={units.height}
                onChange={switchHeight}
              />
            </View>
            <View style={{ flex: stackUnits ? undefined : 1 }}>
              <SegmentedControl
                role="choice"
                accessibilityLabel={tx("screens:onboarding.steps.weightUnits")}
                options={[{ value: "kg", label: tx("screens:onboarding.steps.unitKg") }, { value: "lb", label: tx("screens:onboarding.steps.unitLb") }]}
                value={units.weight}
                onChange={switchWeight}
              />
            </View>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
          {imperial ? (
            <>
              <BigField label={tx("screens:onboarding.steps.heightFt")} value={ft} onChangeText={(t) => setHeight(t.replace(/\D/g, ""), inch)} keyboardType="number-pad" maxLength={1} {...field(0)} error={Number(inch || 0) > 11 ? null : errors.heightCm} />
              <BigField label={tx("screens:onboarding.steps.heightIn")} value={inch} onChangeText={(t) => setHeight(ft, t.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={2} {...field(1)} error={errors.heightCm} accessibilityLabel={tx("screens:onboarding.steps.heightInches")} />
            </>
          ) : (
            <BigField label={tx("screens:onboarding.steps.heightCm")} value={a.heightCm} onChangeText={(t) => update({ heightCm: decimal(t) })} keyboardType="decimal-pad" maxLength={5} {...field(0)} error={errors.heightCm} />
          )}
          {units.weight === "lb" ? (
            <BigField label={tx("screens:onboarding.steps.weightLb")} value={lb} onChangeText={(t) => { const v = decimal(t); setLb(v); update({ weightKg: v ? String(Math.round(weightToKg(Number(v), "lb") * 10) / 10) : "" }); }} keyboardType="decimal-pad" maxLength={5} {...field(w)} error={errors.weightKg} />
          ) : (
            <BigField label={tx("screens:onboarding.steps.weightKg")} value={a.weightKg} onChangeText={(t) => update({ weightKg: decimal(t) })} keyboardType="decimal-pad" maxLength={5} {...field(w)} error={errors.weightKg} />
          )}
        </View>
        {errors.heightCm || errors.weightKg ? (
          <FieldError attempt={attempt} quiet={first !== 1}>{[errors.heightCm, errors.weightKg].filter(Boolean).join(" ")}</FieldError>
        ) : (
          <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.optionalAddThemNowOr")}</Text>
        )}
        {/* Chips, so the optional body question under it is not pushed far below the fold. */}
        <View style={{ gap: 10 }}>
          <SectionLabel>{tx("screens:onboarding.steps.howActiveDayToDay")}</SectionLabel>
          <View accessibilityRole="radiogroup" accessibilityLabel={tx("screens:onboarding.steps.howActiveDayToDay")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {ACTIVITY_OPTIONS.map((o) => (
              <Chip key={o.id} label={o.label} selected={a.activity === o.id} onPress={() => update({ activity: o.id })} />
            ))}
          </View>
          {/* While none is picked: what the plan will use (activityNote), so an empty row is never a guess. */}
          {activityNote(a) ? <Text variant="caption" tone="muted">{activityNote(a)}</Text> : null}
        </View>
        {/* From 18 only (bodyResponseAsked): under 18s are never asked about gaining weight. */}
        {shows.includes("bodyResponse") ? (
          <View style={{ gap: 10 }}>
            <BodyResponseHeading />
            <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.optionalSkipItIfYou")}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={BODY_RESPONSE_QUESTION()} style={{ gap: 10 }}>
              {BODY_RESPONSES_PLAIN.map((o) => (
                <PillRow key={o.id} label={o.label} selected={a.bodyResponse === o.id} onPress={() => update({ bodyResponse: a.bodyResponse === o.id ? null : o.id })} />
              ))}
            </View>
          </View>
        ) : null}
      </>
    </StepFrame>
  );
}

/** Optional: best lifts fill the muscle map on day one. They never earn XP. */
export function LiftsStep({ frame, a, update, onNext }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void }) {
  const [errors, setErrors] = useState<ReturnType<typeof knownLiftsFromForm>["errors"]>({});
  const [repsErrors, setRepsErrors] = useState<ReturnType<typeof knownLiftsFromForm>["errors"]>({});
  const filled = Object.values(a.bestLifts).some((r) => r && (r.weight || r.reps));
  // New to it: one plain line and Continue, which is the same as Skip. The form is a tap away for anyone who knows.
  const [formOpen, setFormOpen] = useState(() => stepQuestions("lifts", a).includes("bestLifts"));
  const skipLifts = frame.onSkip ?? (() => { update({ liftsSkipped: true }); onNext(); });
  if (!formOpen) {
    return (
      <StepFrame
        {...frame}
        onSkip={null}
        footer={(
          <>
            <Button label={tx("screens:onboarding.steps.continue")} onPress={skipLifts} />
            <LinkButton label={tx("screens:onboarding.steps.iKnowMyBestLifts")} onPress={() => setFormOpen(true)} />
          </>
        )}
      >
        <>
          <View style={{ gap: 6 }}>
            <Title>{tx("screens:onboarding.steps.howMuchToLift")}</Title>
            <Sub>{tx("screens:onboarding.steps.newToLiftingSub")}</Sub>
          </View>
          <InfoNote>{tx("screens:onboarding.steps.addBestLiftsLater")}</InfoNote>
        </>
      </StepFrame>
    );
  }
  // Under 18s give a set of 6 to 10 reps, never their heaviest lift, as in main’s onboarding, Progress and Fine-tune
  // (under-18-rules in core, with the age from the birthday).
  const age = onboardingLiftsAge(a);
  const youthNote = bestLiftsYouthNote(age);
  const next = () => {
    const checked = checkBestLiftsForAge(a.bestLifts, age);
    setErrors(checked.errors);
    setRepsErrors(checked.repsErrors);
    if (Object.keys(checked.errors).length === 0 && Object.keys(checked.repsErrors).length === 0) onNext();
  };
  return (
    // One way past the form, as on main: no Skip in the header. Skip is the button below until a lift is typed, then
    // Continue, which checks what was typed.
    <StepFrame
      {...frame}
      numberPad
      onSkip={null}
      footer={
        <View style={{ gap: space.sm }}>
          {filled ? (
            <Button label={tx("screens:onboarding.steps.continue")} onPress={() => { update({ liftsSkipped: false }); next(); }} />
          ) : (
            <Button label={tx("screens:onboarding.steps.skipWorkItOutFrom")} variant="secondary" onPress={skipLifts} />
          )}
        </View>
      }
    >
      <>
        <View style={{ gap: 6 }}>
          <Title>{tx("screens:onboarding.steps.knowYourBestLifts")}</Title>
          <Sub>{tx("screens:onboarding.steps.optionalARecentBestFillsPlain")}</Sub>
        </View>
        {/* Under 18s: why the reps start at 6, kindly. */}
        {youthNote ? <InfoNote>{youthNote}</InfoNote> : null}
        <BestLiftsForm value={a.bestLifts} onChange={(bestLifts) => { setErrors({}); setRepsErrors({}); update({ bestLifts }); }} errors={errors} repsErrors={repsErrors} minReps={bestLiftMinRepsForAge(age)} bodyweightKg={Number(a.weightKg) || 0} />
      </>
    </StepFrame>
  );
}
