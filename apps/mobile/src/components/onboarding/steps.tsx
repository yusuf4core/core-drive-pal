// The onboarding steps, ported screen by screen from the retired web demo (apps/web, in git
// history). All maths comes from packages/core.
import { t as tx } from "@/lib/i18n";
import type { SocialProvider } from "@4core/core/social-sign-in";
import { SocialSignIn } from "@/components/SocialSignIn";
import { TRAINING_TIME_SLOTS, type InviteProfile } from "@4core/core/onboarding";
import {
  ACTIVITY_OPTIONS,
  activityNote,
  answerNotTrainingYet,
  cardioShown,
  chooseTrainingDays,
  bestLiftMinReps,
  bodyStatsOnUnitsChange,
  continueHint,
  continueNote,
  DOB_DIGITS,
  dobDropped,
  dobFromEvent,
  dobKeyIgnored,
  dobOldText,
  dobProblem,
  dobReadBack,
  dobText,
  EQUIPMENT_OPTIONS,
  runningLevelNote,
  SPLIT_PLAIN,
  stepQuestions,
  timeSlotQuestion,
  EXPERIENCE_OPTIONS,
  eventLevelQuestions,
  formatRaceTime,
  goalOptionsFor,
  LEVEL_CHOICES,
  LEVEL_TITLES,
  FREE_LINE,
  parseRaceTime,
  RACE_DISTANCES,
  searchEvents,
  SEX_OPTIONS,
  showMarketingConsent,
  weekdayLetter,
  type BodyStatsUnits,
  type OnboardingAnswers,
  type OnboardingResult,
} from "@4core/core/onboarding-flow";
import { validateSignUp, type SignUpField } from "@4core/core/signup";
import { freeForever } from "@4core/core/free-forever";
import { availableSplits } from "@4core/core/training-plan";
import { CARDIO_CHOICES, CARDIO_LABELS, EVENTS, INJURIES, INJURY_LABELS, RUNNING_LEVEL_LABELS, RUNNING_LEVELS, type EventLevel } from "@4core/core/plan-engine";
import { DateOfBirthField } from "@/components/DateOfBirthField";
import { BODY_RESPONSE_QUESTION, BODY_RESPONSES } from "@4core/core/body-response";
import { BodyResponseHeading } from "@/components/BodyResponseInfo";
import { Check, MailCheck } from "lucide-react-native";
import { LanguageList, languagePickerShown, useLanguageName } from "@/components/LanguageList";
import { useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, Platform, useWindowDimensions, View, type TextInput } from "react-native";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { BestLiftsForm } from "@/components/progress/BestLiftsForm";
import { knownLiftsFromForm, MAX_REPS_FOR_1RM } from "@4core/core/muscle-map";
import { FourMark } from "@/components/FourMark";
import { HexRing } from "@/components/HexRing";
import { Button, Chip, ErrorText, firstError, fixed, isAccessibilityTextSize, radius, SegmentedControl, Sheet, space, useColours, Text, TextField, useFieldChain, type Chained } from "@/ui";
import { setPrefs, useUnits, useWeekSetting } from "@/lib/prefs";
import { dayLabelToWeekday } from "@4core/core/programmes";
import { inWeekOrder } from "@4core/core/week-start";
import { cmToFtIn, ftInToCm, weightToKg, weightValue, type Units } from "@4core/core/units";
import { BigField, CheckRow, ContinueFooter, ErrorStrip, FieldError, StepFrame, type Frame, InfoNote, LinkButton, NumberPills, OptionCard, PillRow, SectionLabel, Sub, Title } from "./parts";

type Update = (changes: Partial<OnboardingAnswers> | ((a: OnboardingAnswers) => Partial<OnboardingAnswers>)) => void;

export function WelcomeStep({ frame, invite, onStart, onSignIn }: { frame: Frame; invite: InviteProfile | null; onStart: () => void; onSignIn: () => void }) {
  const c = useColours();
  const [languages, setLanguages] = useState(false);
  const languageName = useLanguageName();
  return (
    <StepFrame {...frame} footer={(
      <>
        <Button label={tx("screens:onboarding.steps.getStarted")} onPress={onStart} />
        <LinkButton label={tx("screens:onboarding.steps.iAlreadyHaveAnAccount")} onPress={onSignIn} />
        {languagePickerShown() ? (
          <>
            <LinkButton label={tx("screens:onboarding.steps.languageLink", { language: languageName })} onPress={() => setLanguages(true)} />
            <Sheet visible={languages} onClose={() => setLanguages(false)} title={tx("screens:language.choose")}>
              <LanguageList onChosen={() => setLanguages(false)} />
            </Sheet>
          </>
        ) : null}
      </>
    )}>
      <View style={{ flex: 1, minHeight: 360, alignItems: "center", justifyContent: "center", gap: space.xl }}>
        {invite ? (
          <View style={{ width: 88, height: 88, borderRadius: radius.pill, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
            <Text variant="display" maxFontSizeMultiplier={1.2} style={{ fontSize: 38, lineHeight: 52, color: fixed.white }}>{invite.inviterInitials}</Text>
          </View>
        ) : (
          <FourMark size={88} color={c.text} />
        )}
        <Text variant="display" align="center" accessibilityRole="header" maxFontSizeMultiplier={1.5} style={{ fontSize: 36, lineHeight: 49 }}>
          {invite ? tx("screens:onboarding.steps.invitedYouToTrainTogether", { inviterName: invite.inviterName }) : tx("screens:onboarding.steps.fuelTrainAndRecover")}
        </Text>
        <Text tone="muted" align="center" style={{ maxWidth: 300 }}>
          {invite ? tx("screens:onboarding.steps.setUpInAMinute", { inviterName: invite.inviterName }) : tx("screens:onboarding.steps.everyAngleOneApp")}
        </Text>
        <Text variant="bodyStrong" tone="accent" align="center">{FREE_LINE()}</Text>
      </View>
    </StepFrame>
  );
}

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

export function UnderAgeStep({ frame, onRestart }: { frame: Frame; onRestart: () => void }) {
  return (
    <StepFrame {...frame} footer={<Button label={tx("screens:onboarding.steps.backToStart")} variant="secondary" onPress={onRestart} />}>
      <View style={{ gap: space.md }}>
        <Title>{tx("screens:onboarding.steps.notJustYet")}</Title>
        <Text>{tx("screens:onboarding.steps.n4coreIsForAges16")}</Text>
        <Sub>{tx("screens:onboarding.steps.weWouldLoveToHave")}</Sub>
      </View>
    </StepFrame>
  );
}

export function GoalStep({ frame, a, update, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void; canGo: boolean }) {
  return (
    <StepFrame {...frame} footer={<ContinueFooter onPress={onNext} disabled={!canGo} hint={continueHint("goal", a, { canSkip: !!frame.onSkip })} />}>
      <>
        <Title>{tx("screens:onboarding.steps.whatSYourMainGoal")}</Title>
        <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
          {goalOptionsFor(a.dob).map((g) => (
            <OptionCard key={g.id} label={g.label} desc={g.desc} selected={a.goal === g.id} onPress={() => update({ goal: g.id })} />
          ))}
        </View>
      </>
    </StepFrame>
  );
}

/** Days a week first (with “I don’t train yet”), then when, then how to split the week for those who train already. */
export function TrainingStep({ frame, a, update, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void; canGo: boolean }) {
  const splits = availableSplits(a.trainingDays);
  const split = a.split ?? "auto";
  const shows = stepQuestions("training", a);
  const when = timeSlotQuestion(a);
  return (
    <StepFrame {...frame} footer={<ContinueFooter onPress={onNext} disabled={!canGo} hint={continueHint("training", a, { canSkip: !!frame.onSkip })} />}>
      <>
        <View style={{ gap: 10 }}>
          <Title>{tx("screens:onboarding.steps.howManyDaysCanYouTrain")}</Title>
          <NumberPills
            label={tx("screens:onboarding.steps.daysAWeek")}
            options={[2, 3, 4, 5, 6]}
            value={a.notTrainingYet ? null : a.trainingDays}
            onChange={(n) => update((x) => chooseTrainingDays(n, x))}
          />
          <PillRow label={tx("screens:onboarding.steps.iDontTrainYet")} selected={a.notTrainingYet} onPress={() => update((x) => answerNotTrainingYet(x))} />
          {a.notTrainingYet ? <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.weStartYouOn3Days")}</Text> : null}
        </View>
        <View style={{ gap: 10 }}>
          <SectionLabel>{when}</SectionLabel>
          <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.timeSlotSub")}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={when} style={{ gap: 10 }}>
            {TRAINING_TIME_SLOTS.map((slot) => (
              <PillRow key={slot.id} label={slot.label} value={slot.time} selected={a.timeSlot === slot.id} onPress={() => update({ timeSlot: slot.id })} />
            ))}
          </View>
        </View>
        {shows.includes("split") ? (
          <View style={{ gap: 10 }}>
            <SectionLabel>{tx("screens:onboarding.steps.howToSplitYourWeek")}</SectionLabel>
            <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.notSureKeepRecommended")}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={tx("screens:onboarding.steps.howToSplitYourWeek")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {splits.map((s) => (
                <Chip key={s.id} label={s.label} selected={s.id === split} onPress={() => update({ split: s.id })} />
              ))}
            </View>
            <Text tone="muted">{SPLIT_PLAIN[split]()}</Text>
          </View>
        ) : null}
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
          {EXPERIENCE_OPTIONS.map((o) => (
            <OptionCard key={o.id} label={o.label} desc={o.desc} selected={a.experience === o.id} onPress={() => update({ experience: o.id })} />
          ))}
        </View>
        {/* Chips, not rows: all three questions are needed to continue, so the last one stays near the top. */}
        <View style={{ gap: 10 }}>
          <SectionLabel>{tx("screens:onboarding.steps.whatCanYouTrainWith")}</SectionLabel>
          <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.equipmentSub")}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={tx("screens:onboarding.steps.whatCanYouTrainWith")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {EQUIPMENT_OPTIONS.map((o) => (
              <Chip key={o.id} label={o.label} selected={a.equipment === o.id} onPress={() => update({ equipment: o.id })} />
            ))}
          </View>
        </View>
        <InjuryQuestion a={a} update={update} />
      </>
    </StepFrame>
  );
}

/** Train for an event: which one, when, and where the member is now. Only shown after that goal. */
export function EventStep({ frame, a, update, error, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; error: string; onNext: () => void; canGo: boolean }) {
  const [query, setQuery] = useState("");
  const [time, setTime] = useState(() => (a.event?.level.raceTime ? formatRaceTime(a.event.level.raceTime.seconds) : ""));
  const [raceKm, setRaceKm] = useState<number | null>(() => a.event?.level.raceTime?.km ?? null);
  const event = a.event;
  const setLevel = (level: Partial<EventLevel>) => update((x) => (x.event ? { event: { ...x.event, level: { ...x.event.level, ...level } } } : {}));
  if (!event) {
    const found = searchEvents(query);
    return (
      <StepFrame {...frame} footer={<ContinueFooter onPress={onNext} disabled hint={continueHint("event", a, { canSkip: !!frame.onSkip })} />}>
        <>
          <Title>{tx("screens:onboarding.steps.whichEvent")}</Title>
          <TextField label={tx("screens:onboarding.steps.searchEvents")} value={query} onChangeText={setQuery} placeholder={tx("screens:onboarding.steps.marathonTriathlonBoxing")} autoCorrect={false} returnKeyType="search" />
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {found.map((id) => (
              <PillRow key={id} label={EVENTS[id].name} selected={false} onPress={() => update({ event: { id, date: { d: "", m: "", y: "" }, level: {} } })} />
            ))}
            {found.length === 0 ? <Text tone="muted">{tx("screens:onboarding.steps.noEventByThatName")}</Text> : null}
          </View>
        </>
      </StepFrame>
    );
  }
  // A race time counts once both the distance and a real time are in.
  const saveRace = (km: number | null, typed: string) => {
    const seconds = parseRaceTime(typed);
    setLevel({ raceTime: km !== null && seconds ? { km, seconds } : null });
  };
  return (
    <StepFrame {...frame} footer={<ContinueFooter onPress={onNext} disabled={!canGo} hint={continueHint("event", a, { canSkip: !!frame.onSkip })} />}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{EVENTS[event.id].name}</Title>
          <LinkButton label={tx("screens:onboarding.steps.chooseAnotherEvent")} onPress={() => update({ event: null })} />
        </View>
        <DateOfBirthField
          label={tx("screens:onboarding.steps.eventDate")}
          hint={tx("screens:onboarding.steps.between2WeeksAndA")}
          value={{ day: event.date.d, month: event.date.m, year: event.date.y }}
          onChange={(next) =>
            update((x) => {
              if (!x.event) return {};
              const v = next({ day: x.event.date.d, month: x.event.date.m, year: x.event.date.y });
              return { event: { ...x.event, date: { d: v.day, m: v.month, y: v.year } } };
            })
          }
          error={error || null}
        />
        {eventLevelQuestions(event.id).map((q) => (
          <View key={q} style={{ gap: 10 }}>
            <SectionLabel>{LEVEL_TITLES[q]}</SectionLabel>
            {q === "race-time" ? (
              <>
                <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.optionalItSetsYourPaces")}</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel={tx("screens:onboarding.steps.raceDistance")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                  {RACE_DISTANCES.map((d) => (
                    <Chip
                      key={d.km}
                      label={d.label}
                      selected={raceKm === d.km}
                      onPress={() => {
                        const km = raceKm === d.km ? null : d.km;
                        setRaceKm(km);
                        saveRace(km, time);
                      }}
                    />
                  ))}
                </View>
                {raceKm !== null ? (
                  <TextField
                    label={tx("screens:onboarding.steps.time")}
                    value={time}
                    onChangeText={(t) => {
                      const typed = t.replace(/[^\d:]/g, "").slice(0, 8);
                      setTime(typed);
                      saveRace(raceKm, typed);
                    }}
                    placeholder="25:30"
                    keyboardType="numbers-and-punctuation"
                    hint={tx("screens:onboarding.steps.minutesAndSecondsOrHours")}
                  />
                ) : null}
              </>
            ) : (
              <View accessibilityRole="radiogroup" accessibilityLabel={LEVEL_TITLES[q]} style={{ gap: 10 }}>
                {LEVEL_CHOICES[q].map((o) => (
                  <PillRow key={o.id} label={o.label} selected={event.level[q] === o.id} onPress={() => setLevel({ [q]: event.level[q] === o.id ? null : o.id })} />
                ))}
              </View>
            )}
          </View>
        ))}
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
          <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.pickAnyThatHurtWhen")}</Text>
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

/** Favourite cardio, and how much they run now. */
export function CardioStep({ frame, a, update, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void; canGo: boolean }) {
  return (
    <StepFrame {...frame} footer={<ContinueFooter onPress={onNext} disabled={!canGo} hint={continueHint("cardio", a, { canSkip: !!frame.onSkip })} />}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{tx("screens:onboarding.steps.favouriteCardio")}</Title>
          <Sub>{tx("screens:onboarding.steps.favouriteCardioSub")}</Sub>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel={tx("screens:onboarding.steps.favouriteCardio2")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {/* Run is the saved default, as on main, but nothing shows as picked until the member picks it. */}
          {CARDIO_CHOICES.map((o) => (
            <Chip key={o} label={CARDIO_LABELS[o]} selected={cardioShown(a) === o} onPress={() => update({ cardio: o, cardioPicked: true })} />
          ))}
        </View>
        {/* Only after picking Run, or on a plan for sport or an event (asksRunningLevel). */}
        {stepQuestions("cardio", a).includes("running") ? (
          <View style={{ gap: 10 }}>
            <SectionLabel>{tx("screens:onboarding.steps.howMuchDoYouRun")}</SectionLabel>
            {runningLevelNote(a) ? <Text variant="caption" tone="muted">{runningLevelNote(a)}</Text> : null}
            <View accessibilityRole="radiogroup" accessibilityLabel={tx("screens:onboarding.steps.howMuchDoYouRun")} style={{ gap: 10 }}>
              {RUNNING_LEVELS.map((o) => (
                <PillRow key={o} label={RUNNING_LEVEL_LABELS[o]} selected={a.runningLevel === o} onPress={() => update({ runningLevel: o })} />
              ))}
            </View>
          </View>
        ) : null}
      </>
    </StepFrame>
  );
}

/** Units kept on one screen only, for the development preview: the switches then write nothing to the app or account. */
export type LocalUnits = { value: Pick<Units, "height" | "weight">; set: (change: Partial<Pick<Units, "height" | "weight">>) => void };

/** `onNext` gets the units the member typed in, so a mistake is said in them (checkBodyStats in core). */
export function BodyStep({ frame, a, update, errors, attempt, onNext, canGo, localUnits }: { frame: Frame; a: OnboardingAnswers; update: Update; errors: Partial<Record<"sex" | "heightCm" | "weightKg", string>>; attempt?: number; onNext: (units: BodyStatsUnits) => void; canGo: boolean; localUnits?: LocalUnits }) {
  // Sex comes first on screen, then height and weight: only the first error is said on Next.
  const first = firstError([errors.sex, errors.heightCm || errors.weightKg]);
  const decimal = (t: string) => t.replace(",", ".").replace(/[^\d.]/g, "");
  // The app's own units (Profile > Units and formats, from the phone's region: unitsForRegion in core), so onboarding
  // and the rest of the app always agree. The two switches above the boxes change them for the whole app, except in
  // the development preview, which passes `localUnits` so nothing is saved.
  const appUnits = useUnits();
  const units = localUnits?.value ?? appUnits;
  const saveUnits = (change: Partial<Pick<Units, "height" | "weight">>) => (localUnits ? localUnits.set(change) : setPrefs({ units: change }));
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
          <Sub>{tx("screens:onboarding.steps.setsYourEnergyProteinAnd")}</Sub>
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
              {BODY_RESPONSES.map((o) => (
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
  // Under 18s type a best of 6 reps or more: never a one-rep or near-max lift (bestLiftMinReps in core).
  const minReps = bestLiftMinReps(a.dob);
  const next = () => {
    const checked = knownLiftsFromForm(a.bestLifts, { minReps });
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length === 0) onNext();
  };
  return (
    <StepFrame
      {...frame}
      numberPad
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
          <Sub>{tx("screens:onboarding.steps.optionalARecentBestFills")}</Sub>
        </View>
        {/* Under 18s: why the reps start at 6, kindly. */}
        {minReps > 1 ? <InfoNote>{tx("screens:onboarding.steps.youthRepsNote", { min: minReps, max: MAX_REPS_FOR_1RM })}</InfoNote> : null}
        <BestLiftsForm value={a.bestLifts} onChange={(bestLifts) => { setErrors({}); update({ bestLifts }); }} errors={errors} bodyweightKg={Number(a.weightKg) || 0} minReps={minReps} />
      </>
    </StepFrame>
  );
}

const DAY_COLUMN = 42;

export function PlanStep({ frame, result, onConfirm, onChange }: { frame: Frame; result: OnboardingResult; onConfirm: () => void; onChange: () => void }) {
  const c = useColours();
  // The widest short name measured so far; reset when the text size changes, so it can switch back.
  const scale = useWindowDimensions().fontScale;
  const [widest, setWidest] = useState({ scale, width: 0 });
  const fitDay = (width: number) => setWidest((w) => (w.scale !== scale ? { scale, width } : width > w.width ? { scale, width } : w));
  const letters = widest.scale === scale && widest.width > DAY_COLUMN;
  const { weekStart } = useWeekSetting();
  const week = inWeekOrder(result.week, (row) => dayLabelToWeekday(row.dayLabel), weekStart);
  return (
    <StepFrame {...frame} footer={(
      <>
        <Button label={tx("screens:onboarding.steps.looksGood")} onPress={onConfirm} />
        <LinkButton label={tx("screens:onboarding.steps.change")} onPress={onChange} />
      </>
    )}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{tx("screens:onboarding.steps.yourPlan")}</Title>
          {/* Says what the plan is for once (“3 days a week, built to help you build muscle.”), with no name in front. */}
          <Sub>{result.intro}</Sub>
        </View>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: 10 }}>
          <Text variant="subheading">{tx("screens:onboarding.steps.yourWeek")}</Text>
          {result.engine.lengthNote ? <Text variant="caption" tone="muted">{result.engine.lengthNote}</Text> : null}
          {/* Measures the widest short name at the current text size, out of sight. Too wide for the column: letters. */}
          <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: "absolute", opacity: 0, flexDirection: "row" }}>
            {week.map((row) => (
              <Text key={row.dayLabel} variant="data" numberOfLines={1} onLayout={(e) => fitDay(e.nativeEvent.layout.width)}>{row.dayLabel}</Text>
            ))}
          </View>
          {week.map((row) => (
            <View key={row.dayLabel} accessible accessibilityLabel={`${row.dayLabel}, ${row.title}${row.target ? `, ${row.target}` : ""}, ${row.time}`} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 6 }}>
              <Text variant="data" tone="accent" numberOfLines={1} style={{ width: DAY_COLUMN }}>{letters ? weekdayLetter(row.dayLabel) : row.dayLabel}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong">{row.title}</Text>
                {row.target ? <Text variant="caption" tone="muted">{row.target}</Text> : null}
              </View>
              <Text variant="data" tone="muted">{row.time}</Text>
            </View>
          ))}
        </View>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: space.md }}>
          <Text variant="subheading">{tx("screens:onboarding.steps.your4CoresTargets")}</Text>
          {result.cores.map((core) => (
            <View key={core.id} accessible accessibilityLabel={`${core.name}: ${core.target}. ${core.detail}`} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <HexRing colour={c.core[core.id]} value={0} size={44} stroke={6} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="label" tone="muted">{core.name}</Text>
                <Text variant="bodyStrong">{core.target}</Text>
                <Text variant="caption" tone="muted">{core.detail}</Text>
              </View>
            </View>
          ))}
        </View>
        <FreeForeverList />
      </>
    </StepFrame>
  );
}

/** The Free for everyone list from the spec, on the plan screen just before the account. Same lines as the store listing. */
export function FreeForeverList() {
  const c = useColours();
  const list = freeForever();
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm }}>
      <Text variant="subheading">{list.title}</Text>
      {list.items.map((item) => (
        <View key={item.id} style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
          <Check size={18} color={c.accentText} style={{ marginTop: 2 }} accessibilityElementsHidden importantForAccessibility="no" />
          <Text style={{ flex: 1, minWidth: 0 }}>{item.label}</Text>
        </View>
      ))}
      <Text variant="caption" tone="muted">{list.footer}</Text>
    </View>
  );
}

type SaveProps = {
  a: OnboardingAnswers;
  age: number;
  update: Update;
  busy: boolean;
  serverError: string | null;
  onSubmit: (form: { firstName: string; email: string; password: string }) => void;
};

export function SaveStep({ a, age, update, busy, serverError, onSubmit, onSocial, frame }: SaveProps & { frame: Frame; onSocial: (provider: SocialProvider) => Promise<void> }) {
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Partial<Record<SignUpField, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const disabled = !a.healthConsent;
  // On Continue only the first field with an error speaks, and screen reader focus moves to it.
  const first = firstError([errors.firstName, errors.email, errors.password]);

  const submit = () => {
    setAttempt((n) => n + 1);
    const verdict = validateSignUp({ firstName, email, password, dateOfBirth: { day: a.dob.d, month: a.dob.m, year: a.dob.y } });
    if (!verdict.ok) {
      setErrors(verdict.errors);
      return;
    }
    setErrors({});
    onSubmit({ firstName: verdict.value.firstName, email: verdict.value.email, password: verdict.value.password });
  };
  // First name, then email, then password; Return on the password creates the account (once the box is ticked).
  const field = useFieldChain(3, () => {
    if (!disabled && !busy) submit();
  });

  return (
    <StepFrame {...frame} footer={(
      <>
        <Button label={tx("screens:onboarding.steps.continueWithEmail")} onPress={submit} loading={busy} disabled={disabled} />
        {disabled ? <Text variant="caption" tone="muted" align="center">{tx("screens:onboarding.steps.tickTheFirstBoxTo")}</Text> : null}
        <LinkButton label={tx("screens:onboarding.steps.privacyAndTerms")} onPress={() => setPrivacyOpen(true)} />
      </>
    )}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{tx("screens:onboarding.steps.saveYourProgress")}</Title>
          <Sub>{tx("screens:onboarding.steps.keepYourPlanStreakAnd")}</Sub>
        </View>
        <View style={{ gap: 14 }}>
          <CheckRow label={tx("screens:onboarding.steps.iAgree4coreUsesMy")} checked={a.healthConsent} onChange={(v) => update({ healthConsent: v })} />
          {showMarketingConsent(age) ? <CheckRow label={tx("screens:onboarding.steps.sendMeOffersAndNews")} checked={a.marketingConsent} onChange={(v) => update({ marketingConsent: v })} muted /> : null}
        </View>
        {/* Google first: it needs no typing. */}
        <SocialSignIn onPress={onSocial} disabled={disabled} divider="after" />
        <View style={{ gap: space.md }}>
          <TextField label={tx("screens:onboarding.steps.firstName")} value={firstName} onChangeText={setFirstName} error={errors.firstName} attempt={attempt} quiet={first !== 0} autoCapitalize="words" autoCorrect={false} autoComplete="given-name" textContentType="givenName" {...field(0)} />
          <TextField label={tx("screens:onboarding.steps.email")} value={email} onChangeText={setEmail} error={errors.email} attempt={attempt} quiet={first !== 1} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="emailAddress" {...field(1)} />
          <TextField label={tx("screens:onboarding.steps.password")} value={password} onChangeText={setPassword} error={errors.password} attempt={attempt} quiet={first !== 2} hint={tx("screens:onboarding.steps.atLeast8Characters")} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" passwordRules="minlength: 8;" {...field(2)} />
          <ErrorText variant="body">{serverError}</ErrorText>
        </View>
        <Sheet visible={privacyOpen} onClose={() => setPrivacyOpen(false)} title={tx("screens:onboarding.steps.privacyAndTerms")}>
          <Text>
            {tx("screens:onboarding.steps.n4coreUsesYourTrainingAnd")}</Text>
        </Sheet>
      </>
    </StepFrame>
  );
}

/**
 * The last step for a new Google or Apple account (Sign in tapped first): it is already signed in, so there is no email
 * or password. The consent, then Finish makes the profile.
 */
export function FinishProfileStep({ a, age, update, busy, serverError, onFinish, onCancel, frame }: {
  a: OnboardingAnswers;
  age: number;
  update: Update;
  busy: boolean;
  serverError: string | null;
  onFinish: () => void;
  onCancel: () => void;
  frame: Frame;
}) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const disabled = !a.healthConsent;
  return (
    <StepFrame {...frame} footer={(
      <>
        <Button label={tx("screens:onboarding.steps.finish")} onPress={onFinish} loading={busy} disabled={disabled} />
        {disabled ? <Text variant="caption" tone="muted" align="center">{tx("screens:onboarding.steps.tickTheFirstBoxTo")}</Text> : null}
        <LinkButton label={tx("screens:onboarding.steps.privacyAndTerms")} onPress={() => setPrivacyOpen(true)} />
        <LinkButton label={tx("screens:onboarding.steps.cancelAndDeleteThisAccount")} onPress={onCancel} />
      </>
    )}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{tx("screens:onboarding.steps.finishYourAccount")}</Title>
          <Sub>{tx("screens:onboarding.steps.keepYourPlanStreakAnd")}</Sub>
        </View>
        <View style={{ gap: 14 }}>
          <CheckRow label={tx("screens:onboarding.steps.iAgree4coreUsesMy")} checked={a.healthConsent} onChange={(v) => update({ healthConsent: v })} />
          {showMarketingConsent(age) ? <CheckRow label={tx("screens:onboarding.steps.sendMeOffersAndNews")} checked={a.marketingConsent} onChange={(v) => update({ marketingConsent: v })} muted /> : null}
        </View>
        <ErrorText variant="body">{serverError}</ErrorText>
        <Sheet visible={privacyOpen} onClose={() => setPrivacyOpen(false)} title={tx("screens:onboarding.steps.privacyAndTerms")}>
          <Text>
            {tx("screens:onboarding.steps.n4coreUsesYourTrainingAnd")}</Text>
        </Sheet>
      </>
    </StepFrame>
  );
}

export function CheckEmailStep({ frame, email, sentAt, onVerify, onResend, onChangeEmail, onSignIn }: {
  frame: Frame;
  email: string;
  sentAt: number | null;
  onVerify: (code: string) => Promise<string | null>;
  onResend: () => Promise<string | null>;
  onChangeEmail: () => void;
  onSignIn: () => void;
}) {
  const c = useColours();
  return (
    <StepFrame {...frame} footer={(
      <>
        <LinkButton label={tx("screens:onboarding.steps.useADifferentEmail")} onPress={onChangeEmail} />
        <LinkButton label={tx("screens:onboarding.steps.iAlreadyHaveAnAccount")} onPress={onSignIn} />
      </>
    )}>
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.md }}>
          <MailCheck size={40} color={c.accentText} />
          <Title>{tx("screens:onboarding.steps.checkYourEmail")}</Title>
        </View>
        <EmailCodeForm email={email} sentAt={sentAt} onVerify={onVerify} onResend={onResend} />
        <Text variant="caption" tone="muted">{tx("screens:onboarding.steps.yourPlanIsSavedOn")}</Text>
      </View>
    </StepFrame>
  );
}
