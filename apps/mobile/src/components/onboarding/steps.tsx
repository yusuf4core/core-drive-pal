// The onboarding steps, ported screen by screen from the retired web demo (apps/web, in git
// history). All maths comes from packages/core.
import type { SocialProvider } from "@4core/core/social-sign-in";
import { SocialSignIn } from "@/components/SocialSignIn";
import { formatLitres } from "@4core/core/cores";
import { firstLogDrinksRemaining, TRAINING_TIME_SLOTS, type InviteProfile } from "@4core/core/onboarding";
import {
  ACTIVITY_OPTIONS,
  EQUIPMENT_OPTIONS,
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
  type OnboardingAnswers,
  type OnboardingResult,
} from "@4core/core/onboarding-flow";
import { validateSignUp, type SignUpField } from "@4core/core/signup";
import { availableSplits } from "@4core/core/training-plan";
import { CARDIO_CHOICES, CARDIO_LABELS, EVENTS, INJURIES, INJURY_LABELS, RUNNING_LEVEL_LABELS, RUNNING_LEVELS, type EventLevel } from "@4core/core/plan-engine";
import { DateOfBirthField } from "@/components/DateOfBirthField";
import { BODY_RESPONSE_QUESTION, BODY_RESPONSES } from "@4core/core/body-response";
import { BodyResponseHeading } from "@/components/BodyResponseInfo";
import { Flame, MailCheck } from "lucide-react-native";
import { useState } from "react";
import { Share, useWindowDimensions, View } from "react-native";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { BestLiftsForm } from "@/components/progress/BestLiftsForm";
import { knownLiftsFromForm } from "@4core/core/muscle-map";
import { FourMark } from "@/components/FourMark";
import { HexRing } from "@/components/HexRing";
import { Button, Chip, fixed, radius, SegmentedControl, Sheet, space, useColours, Text, TextField } from "@/ui";
import { useUnits, useWeekSetting } from "@/lib/prefs";
import { dayLabelToWeekday } from "@4core/core/programmes";
import { inWeekOrder } from "@4core/core/week-start";
import { cmToFtIn, formatLiquid, ftInToCm, weightToKg, weightValue } from "@4core/core/units";
import { BigField, CheckRow, ErrorStrip, StepFrame, type Frame, InfoNote, LinkButton, NumberPills, OptionCard, PillRow, SectionLabel, Sub, Title } from "./parts";

type Update = (changes: Partial<OnboardingAnswers> | ((a: OnboardingAnswers) => Partial<OnboardingAnswers>)) => void;

export function WelcomeStep({ frame, invite, onStart, onSignIn }: { frame: Frame; invite: InviteProfile | null; onStart: () => void; onSignIn: () => void }) {
  const c = useColours();
  return (
    <StepFrame {...frame} footer={(
      <>
        <Button label="Get started" onPress={onStart} />
        <LinkButton label="I already have an account" onPress={onSignIn} />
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
          {invite ? `${invite.inviterName} invited you to train together` : "Fuel, train and recover."}
        </Text>
        <Text tone="muted" align="center" style={{ maxWidth: 300 }}>
          {invite ? `Set up in a minute, then join ${invite.inviterName}’s group.` : "Every angle, one app."}
        </Text>
        <Text variant="bodyStrong" tone="accent" align="center">{FREE_LINE}</Text>
      </View>
    </StepFrame>
  );
}

export function BirthdayStep({ frame, a, update, error, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; error: string; onNext: () => void; canGo: boolean }) {
  const parts = [
    { key: "d", label: "Day", placeholder: "DD", max: 2, flex: 1 },
    { key: "m", label: "Month", placeholder: "MM", max: 2, flex: 1 },
    { key: "y", label: "Year", placeholder: "YYYY", max: 4, flex: 1.5 },
  ] as const;
  return (
    <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled={!canGo} />}>
      <>
        <View style={{ gap: 6 }}>
          <Title>When’s your birthday?</Title>
          <Sub>So we keep your plan and offers right for your age.</Sub>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {parts.map((p) => (
            <View key={p.key} style={{ flex: p.flex, minWidth: 0 }}>
              <BigField
                label={p.label}
                accessibilityLabel={`Birthday, ${p.label.toLowerCase()}`}
                value={a.dob[p.key]}
                onChangeText={(t) => update((cur) => ({ dob: { ...cur.dob, [p.key]: t.replace(/\D/g, "") } }))}
                placeholder={p.placeholder}
                keyboardType="number-pad"
                maxLength={p.max}
                error={!!error}
                returnKeyType={p.key === "y" ? "done" : "next"}
                onSubmitEditing={p.key === "y" ? onNext : undefined}
              />
            </View>
          ))}
        </View>
        {error ? <ErrorStrip>{error}</ErrorStrip> : null}
        <InfoNote>Under 18? Social and offers stay off until you choose to turn them on.</InfoNote>
      </>
    </StepFrame>
  );
}

export function UnderAgeStep({ frame, onRestart }: { frame: Frame; onRestart: () => void }) {
  return (
    <StepFrame {...frame} footer={<Button label="Back to start" variant="secondary" onPress={onRestart} />}>
      <View style={{ gap: space.md }}>
        <Title>Not just yet</Title>
        <Text>4Core is for ages 16 and up.</Text>
        <Sub>We would love to have you when you turn 16. We have not saved anything you entered.</Sub>
      </View>
    </StepFrame>
  );
}

export function GoalStep({ frame, a, update, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void; canGo: boolean }) {
  return (
    <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled={!canGo} />}>
      <>
        <Title>What’s your main goal?</Title>
        <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
          {goalOptionsFor(a.dob).map((g) => (
            <OptionCard key={g.id} label={g.label} desc={g.desc} selected={a.goal === g.id} onPress={() => update({ goal: g.id })} />
          ))}
        </View>
      </>
    </StepFrame>
  );
}

export function TrainingStep({ frame, a, update, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void; canGo: boolean }) {
  const splits = availableSplits(a.trainingDays);
  const split = a.split ?? "auto";
  return (
    <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled={!canGo} />}>
      <>
        <View style={{ gap: 10 }}>
          <Title>How often do you train?</Title>
          <Text variant="label" tone="muted">Choose your split</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Choose your split" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {splits.map((s) => (
              <Chip key={s.id} label={s.label} selected={s.id === split} onPress={() => update({ split: s.id })} />
            ))}
          </View>
          <Text variant="caption" tone="muted">{splits.find((s) => s.id === split)?.explanation}</Text>
          <NumberPills
            label="Days a week"
            options={[2, 3, 4, 5, 6]}
            value={a.trainingDays}
            onChange={(n) => update({ trainingDays: n, ...(availableSplits(n).some((s) => s.id === split) ? {} : { split: "auto" }) })}
          />
          <Text variant="label" tone="muted">days a week</Text>
        </View>
        <View style={{ gap: 10 }}>
          <SectionLabel>Usually train</SectionLabel>
          <View accessibilityRole="radiogroup" accessibilityLabel="Usually train" style={{ gap: 10 }}>
            {TRAINING_TIME_SLOTS.map((slot) => (
              <PillRow key={slot.id} label={slot.label} value={slot.time} selected={a.timeSlot === slot.id} onPress={() => update({ timeSlot: slot.id })} />
            ))}
          </View>
        </View>
      </>
    </StepFrame>
  );
}

export function ExperienceStep({ frame, a, update, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void; canGo: boolean }) {
  return (
    <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled={!canGo} />}>
      <>
        <Title>How long have you trained?</Title>
        <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
          {EXPERIENCE_OPTIONS.map((o) => (
            <OptionCard key={o.id} label={o.label} desc={o.desc} selected={a.experience === o.id} onPress={() => update({ experience: o.id })} />
          ))}
        </View>
        <SectionLabel>What can you train with?</SectionLabel>
        <View accessibilityRole="radiogroup" accessibilityLabel="What can you train with?" style={{ gap: 10 }}>
          {EQUIPMENT_OPTIONS.map((o) => (
            <PillRow key={o.id} label={o.label} selected={a.equipment === o.id} onPress={() => update({ equipment: o.id })} />
          ))}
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
      <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled />}>
        <>
          <Title>Which event?</Title>
          <TextField label="Search events" value={query} onChangeText={setQuery} placeholder="Marathon, triathlon, boxing" autoCorrect={false} returnKeyType="search" />
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {found.map((id) => (
              <PillRow key={id} label={EVENTS[id].name} selected={false} onPress={() => update({ event: { id, date: { d: "", m: "", y: "" }, level: {} } })} />
            ))}
            {found.length === 0 ? <Text tone="muted">No event by that name. Try a shorter word.</Text> : null}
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
    <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled={!canGo} />}>
      <>
        <View style={{ gap: 6 }}>
          <Title>{EVENTS[event.id].name}</Title>
          <LinkButton label="Choose another event" onPress={() => update({ event: null })} />
        </View>
        <DateOfBirthField
          label="Event date"
          hint="Between 2 weeks and a year away."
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
                <Text variant="caption" tone="muted">Optional. It sets your paces.</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel="Race distance" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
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
                    label="Time"
                    value={time}
                    onChangeText={(t) => {
                      const typed = t.replace(/[^\d:]/g, "").slice(0, 8);
                      setTime(typed);
                      saveRace(raceKm, typed);
                    }}
                    placeholder="25:30"
                    keyboardType="numbers-and-punctuation"
                    hint="Minutes and seconds, or hours too: 1:52:10."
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
      <SectionLabel>Any injuries or pain?</SectionLabel>
      <SegmentedControl
        options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]}
        value={a.injuryAnswer}
        onChange={(injuryAnswer) => update({ injuryAnswer, ...(injuryAnswer === "no" ? { injuries: [] } : {}) })}
      />
      {a.injuryAnswer === "yes" ? (
        <>
          <Text variant="caption" tone="muted">Pick any that hurt when you train. We swap the moves that load them. You can add these later too. See a professional for pain that lasts.</Text>
          <View accessibilityLabel="Where does it hurt?" style={{ gap: 10 }}>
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
    <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled={!canGo} />}>
      <>
        <Title>Favourite cardio?</Title>
        <View accessibilityRole="radiogroup" accessibilityLabel="Favourite cardio" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {CARDIO_CHOICES.map((o) => (
            <Chip key={o} label={CARDIO_LABELS[o]} selected={a.cardio === o} onPress={() => update({ cardio: o })} />
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <SectionLabel>How much do you run now?</SectionLabel>
          <View accessibilityRole="radiogroup" accessibilityLabel="How much do you run now?" style={{ gap: 10 }}>
            {RUNNING_LEVELS.map((o) => (
              <PillRow key={o} label={RUNNING_LEVEL_LABELS[o]} selected={a.runningLevel === o} onPress={() => update({ runningLevel: o })} />
            ))}
          </View>
        </View>
      </>
    </StepFrame>
  );
}

export function BodyStep({ frame, a, update, errors, onNext, canGo }: { frame: Frame; a: OnboardingAnswers; update: Update; errors: Partial<Record<"sex" | "heightCm" | "weightKg", string>>; onNext: () => void; canGo: boolean }) {
  const decimal = (t: string) => t.replace(",", ".").replace(/[^\d.]/g, "");
  const units = useUnits();
  // Imperial entries are typed here and saved in metric, as the answers always are.
  const startFtIn = a.heightCm ? cmToFtIn(Number(a.heightCm)) : null;
  const [ft, setFt] = useState(startFtIn ? String(startFtIn.ft) : "");
  const [inch, setInch] = useState(startFtIn ? String(startFtIn.in) : "");
  const [lb, setLb] = useState(a.weightKg ? String(weightValue(Number(a.weightKg), "lb", 0)) : "");
  const setHeight = (f: string, i: string) => {
    setFt(f);
    setInch(i);
    update({ heightCm: f ? String(Math.round(ftInToCm(Number(f), Number(i || 0)))) : "" });
  };
  return (
    <StepFrame {...frame} footer={<Button label="Continue" onPress={onNext} disabled={!canGo} />}>
      <>
        <View style={{ gap: 6 }}>
          <Title>About you</Title>
          <Sub>Sets your energy, protein and water targets.</Sub>
        </View>
        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="muted">Sex</Text>
          <SegmentedControl
            options={SEX_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
            value={a.sex}
            onChange={(sex) => update({ sex })}
          />
          {errors.sex ? <Text variant="caption" tone="danger">{errors.sex}</Text> : null}
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {units.height === "ft-in" ? (
            <>
              <BigField label="Height (ft)" value={ft} onChangeText={(t) => setHeight(t.replace(/\D/g, ""), inch)} placeholder="5" keyboardType="number-pad" maxLength={1} error={!!errors.heightCm} />
              <BigField label="(in)" value={inch} onChangeText={(t) => setHeight(ft, t.replace(/\D/g, ""))} placeholder="9" keyboardType="number-pad" maxLength={2} error={!!errors.heightCm} accessibilityLabel="Height, inches" />
            </>
          ) : (
            <BigField label="Height (cm)" value={a.heightCm} onChangeText={(t) => update({ heightCm: decimal(t) })} placeholder="175" keyboardType="decimal-pad" maxLength={5} error={!!errors.heightCm} />
          )}
          {units.weight === "lb" ? (
            <BigField label="Weight (lb)" value={lb} onChangeText={(t) => { const v = decimal(t); setLb(v); update({ weightKg: v ? String(Math.round(weightToKg(Number(v), "lb") * 10) / 10) : "" }); }} placeholder="155" keyboardType="decimal-pad" maxLength={5} error={!!errors.weightKg} />
          ) : (
            <BigField label="Weight (kg)" value={a.weightKg} onChangeText={(t) => update({ weightKg: decimal(t) })} placeholder="70" keyboardType="decimal-pad" maxLength={5} error={!!errors.weightKg} />
          )}
        </View>
        {errors.heightCm || errors.weightKg ? (
          <Text variant="caption" tone="danger">{[errors.heightCm, errors.weightKg].filter(Boolean).join(" ")}</Text>
        ) : (
          <Text variant="caption" tone="muted">Optional. Add them now or later in Profile.</Text>
        )}
        <View style={{ gap: 10 }}>
          <SectionLabel>Day to day</SectionLabel>
          <View accessibilityRole="radiogroup" accessibilityLabel="Day to day" style={{ gap: 10 }}>
            {ACTIVITY_OPTIONS.map((o) => (
              <PillRow key={o.id} label={o.label} selected={(a.activity ?? "moderate") === o.id} onPress={() => update({ activity: o.id })} />
            ))}
          </View>
        </View>
        <View style={{ gap: 10 }}>
          <BodyResponseHeading />
          <Text variant="caption" tone="muted">Optional. Skip it if you like, and change it later in Profile.</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={BODY_RESPONSE_QUESTION} style={{ gap: 10 }}>
            {BODY_RESPONSES.map((o) => (
              <PillRow key={o.id} label={o.label} selected={a.bodyResponse === o.id} onPress={() => update({ bodyResponse: a.bodyResponse === o.id ? null : o.id })} />
            ))}
          </View>
        </View>
      </>
    </StepFrame>
  );
}

/** Optional: best lifts fill the muscle map on day one. They never earn XP. */
export function LiftsStep({ frame, a, update, onNext }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void }) {
  const [errors, setErrors] = useState<ReturnType<typeof knownLiftsFromForm>["errors"]>({});
  const filled = Object.values(a.bestLifts).some((r) => r && (r.weight || r.reps));
  const next = () => {
    const checked = knownLiftsFromForm(a.bestLifts);
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length === 0) onNext();
  };
  return (
    <StepFrame
      {...frame}
      footer={
        <View style={{ gap: space.sm }}>
          {filled ? (
            <Button label="Continue" onPress={() => { update({ liftsSkipped: false }); next(); }} />
          ) : (
            <Button label="Skip, work it out from my first sessions" variant="secondary" onPress={() => { update({ liftsSkipped: true }); onNext(); }} />
          )}
        </View>
      }
    >
      <>
        <View style={{ gap: 6 }}>
          <Title>Know your best lifts?</Title>
          <Sub>Optional. A recent best fills your muscle map from day one. Skip any you don’t know.</Sub>
        </View>
        <BestLiftsForm value={a.bestLifts} onChange={(bestLifts) => { setErrors({}); update({ bestLifts }); }} errors={errors} bodyweightKg={Number(a.weightKg) || 0} />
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
        <Button label="Looks good" onPress={onConfirm} />
        <LinkButton label="Change" onPress={onChange} />
      </>
    )}>
      <>
        <View style={{ gap: 6 }}>
          <Title>Your plan</Title>
          <Sub>{result.plan.name}. {result.intro}</Sub>
        </View>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: 10 }}>
          <Text variant="subheading">Your week</Text>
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
          <Text variant="subheading">Your 4 Cores targets</Text>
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
      </>
    </StepFrame>
  );
}

export function FirstLogStep({ frame, a, waterTargetMl, onLog, onContinue }: { frame: Frame; a: OnboardingAnswers; waterTargetMl: number; onLog: () => void; onContinue: () => void }) {
  const units = useUnits();
  const c = useColours();
  const logged = a.firstDrinkLogged;
  const waterMl = logged ? 250 : 0;
  const pct = Math.min(100, Math.round((waterMl / Math.max(1, waterTargetMl)) * 100));
  const drinksLeft = firstLogDrinksRemaining(waterMl, waterTargetMl, 250);
  const share = () => void Share.share({ message: "Started my Hydration core and 1-day streak on 4Core." }).catch(() => undefined);
  return (
    <StepFrame {...frame} footer={logged ? (
      <>
        <Button label="Continue" onPress={onContinue} />
        <LinkButton label="Share" onPress={share} />
      </>
    ) : (
      <Button label="Log a glass of water" onPress={onLog} />
    )}>
      <View style={{ alignItems: "center", gap: space.xl, paddingTop: space.md }}>
        <Text variant="display" align="center" accessibilityRole="header" maxFontSizeMultiplier={1.5} style={{ fontSize: 34, lineHeight: 46 }}>
          {logged ? "Hydration started" : "Start your first core"}
        </Text>
        <HexRing
          colour={c.core.hydration}
          value={logged ? Math.max(10, pct) : 0}
          size={172}
          label={`Hydration ${logged ? pct : 0} percent`}
          lines={[{ text: `${logged ? pct : 0}%`, variant: "title" }, { text: units.liquid === "fl-oz" ? formatLiquid(waterMl, "fl-oz") : `${formatLitres(waterMl)} L`, variant: "label", tone: "muted" }, { text: `of ${units.liquid === "fl-oz" ? formatLiquid(waterTargetMl, "fl-oz") : `${formatLitres(waterTargetMl)} L`}`, variant: "caption", tone: "muted" }]}
        />
        {logged ? (
          <>
            <Text tone="muted" align="center" style={{ maxWidth: 320 }}>
              {drinksLeft === 0
                ? "Hydration target closed for today. Your streak starts today."
                : drinksLeft === 1
                  ? "1 more drink closes it today. Your streak starts today."
                  : `${drinksLeft} more drinks closes it today. Your streak starts today.`}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
              <View style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.accentSoft }}>
                <Text variant="label" tone="accent">+10 XP</Text>
              </View>
              <View accessible accessibilityLabel="1-day streak" style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.surface, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text variant="label">1-day streak</Text>
                <Flame size={16} color={c.core.energy} fill={c.core.energy} />
              </View>
            </View>
          </>
        ) : (
          <Text tone="muted" align="center" style={{ maxWidth: 320 }}>Tap once to start today’s Hydration core and kick off your streak.</Text>
        )}
      </View>
    </StepFrame>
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
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const disabled = !a.healthConsent;

  const submit = () => {
    const verdict = validateSignUp({ firstName, email, password, dateOfBirth: { day: a.dob.d, month: a.dob.m, year: a.dob.y } });
    if (!verdict.ok) {
      setErrors(verdict.errors);
      return;
    }
    setErrors({});
    onSubmit({ firstName: verdict.value.firstName, email: verdict.value.email, password: verdict.value.password });
  };

  return (
    <StepFrame {...frame} footer={(
      <>
        <Button label="Continue with email" onPress={submit} loading={busy} disabled={disabled} />
        <SocialSignIn onPress={onSocial} disabled={disabled} divider="before" />
        {disabled ? <Text variant="caption" tone="muted" align="center">Tick the first box to continue.</Text> : null}
        <LinkButton label="Privacy and terms" onPress={() => setPrivacyOpen(true)} />
      </>
    )}>
      <>
        <View style={{ gap: 6 }}>
          <Title>Save your progress</Title>
          <Sub>Keep your plan, streak and points.</Sub>
        </View>
        <View style={{ gap: 14 }}>
          <CheckRow label="I agree 4Core uses my health and training data to build my plan." checked={a.healthConsent} onChange={(v) => update({ healthConsent: v })} />
          {showMarketingConsent(age) ? <CheckRow label="Send me offers and news" checked={a.marketingConsent} onChange={(v) => update({ marketingConsent: v })} muted /> : null}
        </View>
        <View style={{ gap: space.md }}>
          <TextField label="First name" value={firstName} onChangeText={setFirstName} error={errors.firstName} autoComplete="given-name" textContentType="givenName" />
          <TextField label="Email" value={email} onChangeText={setEmail} error={errors.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
          <TextField label="Password" value={password} onChangeText={setPassword} error={errors.password} hint="At least 8 characters." secureTextEntry autoComplete="new-password" textContentType="newPassword" />
          {serverError ? <Text tone="danger" accessibilityRole="alert">{serverError}</Text> : null}
        </View>
        <Sheet visible={privacyOpen} onClose={() => setPrivacyOpen(false)} title="Privacy and terms">
          <Text>
            4Core uses your training and nutrition logs to calculate daily targets and coaching. Food and body data stay private and are never shared with friends or groups. You can export or delete your data any time in Profile.
          </Text>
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
        <Button label="Finish" onPress={onFinish} loading={busy} disabled={disabled} />
        {disabled ? <Text variant="caption" tone="muted" align="center">Tick the first box to continue.</Text> : null}
        <LinkButton label="Privacy and terms" onPress={() => setPrivacyOpen(true)} />
        <LinkButton label="Cancel and delete this account" onPress={onCancel} />
      </>
    )}>
      <>
        <View style={{ gap: 6 }}>
          <Title>Finish your account</Title>
          <Sub>Keep your plan, streak and points.</Sub>
        </View>
        <View style={{ gap: 14 }}>
          <CheckRow label="I agree 4Core uses my health and training data to build my plan." checked={a.healthConsent} onChange={(v) => update({ healthConsent: v })} />
          {showMarketingConsent(age) ? <CheckRow label="Send me offers and news" checked={a.marketingConsent} onChange={(v) => update({ marketingConsent: v })} muted /> : null}
        </View>
        {serverError ? <Text tone="danger" accessibilityRole="alert">{serverError}</Text> : null}
        <Sheet visible={privacyOpen} onClose={() => setPrivacyOpen(false)} title="Privacy and terms">
          <Text>
            4Core uses your training and nutrition logs to calculate daily targets and coaching. Food and body data stay private and are never shared with friends or groups. You can export or delete your data any time in Profile.
          </Text>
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
        <LinkButton label="Use a different email" onPress={onChangeEmail} />
        <LinkButton label="I already have an account" onPress={onSignIn} />
      </>
    )}>
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.md }}>
          <MailCheck size={40} color={c.accentText} />
          <Title>Check your email</Title>
        </View>
        <EmailCodeForm email={email} sentAt={sentAt} onVerify={onVerify} onResend={onResend} />
        <Text variant="caption" tone="muted">Your plan is saved on this phone until then.</Text>
      </View>
    </StepFrame>
  );
}
