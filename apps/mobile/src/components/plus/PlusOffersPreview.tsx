// Development preview of every 4Core Plus offer and the mark (fourcore://dev/plus?view=...). Made-up state only: each
// view asks the same gate in core as the app (plusOfferDecision) with a made-up member, so `&age=16` shows exactly what
// an under 18 sees: the screen with nothing of Plus. Buttons here do nothing.
import { FREE_AI_USES_A_DAY, PLUS_AI_USES_A_DAY } from "@4core/core/plus";
import { coachLimitOffer, plusOfferDecision, PLUS_NOWHERE_BUSY, PLUS_PREVIEW_IDS, storyOffer, streakFreezeOffer, type PlusEntry, type PlusPreviewId, type PromptRecord } from "@4core/core/plus-offers";
import { recapToday, recapWeek, weeklyRecap } from "@4core/core/recap";
import { MONDAY_WEEK } from "@4core/core/week-start";
import { METRIC } from "@4core/core/units";
import { aiResetsAt } from "@4core/core/coach";
import { View } from "react-native";
import { CapNote } from "@/components/coach/CapNote";
import { t } from "@/lib/i18n";
import { Button, Header, palette, Screen, space, Text, useColours } from "@/ui";
import { PLUS_MARK_NOTES, PLUS_MARK_OPTIONS, type PlusMarkOption } from "./mark";
import { PlusMark } from "./PlusMark";
import { PlusFeaturePreview, PlusOfferCard, ProfilePlusCard } from "./PlusOfferCard";

const noop = () => undefined;
const TODAY = "2027-01-20";

export const OFFER_VIEWS = ["marks", "mark-a", "mark-b", "mark-c", "coach-card", "coach-plus", "profile-card", "recap-last", "wrapped-last", "streak", "feature"] as const;
export type OfferView = (typeof OFFER_VIEWS)[number];

/** What the gate says for a made-up member: an adult on the free plan unless the link says otherwise. */
function shows(entry: PlusEntry, o: { age: number; plus?: boolean; used?: boolean; ignoreBuilt?: boolean }): boolean {
  const history: PromptRecord[] = o.used ? [{ entry: entry === "recapLast" ? "coachLimit" : "recapLast", day: TODAY }] : [];
  const d = plusOfferDecision(entry, { flagOn: true, adult: o.age >= 18, hasPlus: o.plus ?? false, where: PLUS_NOWHERE_BUSY, history, today: TODAY });
  // The streak line waits for streak freezes to be built; the preview can still draw it for the owner.
  return d.show || (o.ignoreBuilt === true && d.reason === "not-built" && o.age >= 18 && !o.plus && !o.used);
}

/** One option on the theme in use: large (the paywall), on a card, and small. */
function OneMark({ option }: { option: PlusMarkOption }) {
  const o = coachLimitOffer();
  return (
    <Screen header={<Header title={t("plus:name")} />}>
      <View style={{ gap: space.xl }}>
        <PlusMark option={option} height={56} />
        <PlusMark option={option} height={40} />
        <PlusOfferCard line={o.line} seePlus={o.seePlus} notNow={o.notNow} mark={<PlusMark option={option} height={18} />} onSeePlus={noop} onNotNow={noop} />
        <View style={{ flexDirection: "row", gap: space.lg, alignItems: "center" }}>
          <PlusMark option={option} height={18} />
          <PlusMark option={option} height={14} />
        </View>
      </View>
    </Screen>
  );
}

/** Every option, light and dark side by side on their own grounds, large and small, with what differs. */
function AllMarks() {
  return (
    <Screen header={<Header title={t("plus:name")} />}>
      {PLUS_MARK_OPTIONS.map((option) => (
        <View key={option} style={{ gap: space.sm }}>
          <Text variant="label">{PLUS_MARK_NOTES[option]}</Text>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {(["light", "dark"] as const).map((scheme) => (
              <View key={scheme} style={{ flex: 1, gap: space.md, padding: space.md, borderRadius: 12, backgroundColor: palette[scheme].surface, alignItems: "flex-start" }}>
                <PlusMark option={option} scheme={scheme} height={34} />
                <PlusMark option={option} scheme={scheme} height={16} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

/** The coach at the day's limit: the coach's line, and the card under it when the gate allows. */
function Coach({ age, plus, used }: { age: number; plus: boolean; used: boolean }) {
  const c = useColours();
  const show = !plus && shows("coachLimit", { age, used });
  const o = coachLimitOffer();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "flex-end" }}>
      <CapNote
        resetsAt={aiResetsAt(Date.parse(`${TODAY}T15:00:00Z`))}
        cap={plus ? PLUS_AI_USES_A_DAY : FREE_AI_USES_A_DAY}
        bottom={space.xl}
        offer={show ? <PlusOfferCard line={o.line} seePlus={o.seePlus} notNow={o.notNow} mark={<PlusMark height={18} />} onSeePlus={noop} onNotNow={noop} /> : null}
      />
    </View>
  );
}

/** The last card of the weekly recap or Wrapped, with its footer: the quiet mention above Done. */
function StoryLast({ age, used, kind }: { age: number; used: boolean; kind: "week" | "month" }) {
  const c = useColours();
  const { from, to } = recapWeek(recapToday(Date.parse(`${TODAY}T12:00:00Z`)), MONDAY_WEEK);
  const story = weeklyRecap({ from, to, workouts: [], earlier: [], xp: [], cores: [], who: { firstName: "", age, units: METRIC }, streakDays: 12, plannedDays: 3 });
  const card = story.cards[story.cards.length - 1]!;
  const show = shows(kind === "week" ? "recapLast" : "wrappedLast", { age, used });
  const o = storyOffer();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: space.huge }}>
      <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: space.xxl, gap: space.md }}>
        <Text variant="label" tone="accent">{card.eyebrow}</Text>
        <Text variant="title">{card.value}</Text>
        <Text variant="heading">{card.title}</Text>
        <Text tone="muted">{card.detail}</Text>
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl, gap: space.sm }}>
        {show ? <PlusOfferCard line={o.line} seePlus={o.seePlus} notNow={o.notNow} mark={<PlusMark height={18} />} onSeePlus={noop} onNotNow={noop} /> : null}
        <Button label={t("recap:screen.done")} onPress={noop} />
      </View>
    </View>
  );
}

function Streak({ age, used }: { age: number; used: boolean }) {
  const show = shows("streakFreeze", { age, used, ignoreBuilt: true });
  const o = streakFreezeOffer();
  return (
    <Screen header={<Header title={t("screens:app.streak.streak")} />}>
      <Text tone="muted" style={{ textAlign: "center" }}>{t("game:game.logAMealHitYour")}</Text>
      {show ? <PlusOfferCard line={o.line} seePlus={o.seePlus} notNow={o.notNow} mark={<PlusMark height={18} />} onSeePlus={noop} onNotNow={noop} /> : null}
    </Screen>
  );
}

export function PlusOffersPreview({ view, age, plus, used, feature }: { view: OfferView; age: number; plus: boolean; used: boolean; feature: string | undefined }) {
  if (view === "marks") return <AllMarks />;
  if (view === "mark-a" || view === "mark-b" || view === "mark-c") return <OneMark option={view.slice(5) as PlusMarkOption} />;
  if (view === "coach-card") return <Coach age={age} plus={false} used={used} />;
  if (view === "coach-plus") return <Coach age={age} plus used={used} />;
  if (view === "recap-last") return <StoryLast age={age} used={used} kind="week" />;
  if (view === "wrapped-last") return <StoryLast age={age} used={used} kind="month" />;
  if (view === "streak") return <Streak age={age} used={used} />;
  if (view === "profile-card") {
    return (
      <Screen header={<Header title={t("screens:app.profile.profile")} />}>
        {shows("profileCard", { age, plus }) ? <ProfilePlusCard onSeePlus={noop} /> : null}
      </Screen>
    );
  }
  const id = (PLUS_PREVIEW_IDS as readonly string[]).includes(feature ?? "") ? (feature as PlusPreviewId) : "history90";
  // A feature's preview shows once its feature is built; the development preview draws it for the owner now.
  return (
    <Screen header={<Header title={t(`plus:preview.${id}.title`)} />}>
      {age >= 18 && !plus ? <PlusFeaturePreview id={id} onSeePlus={noop} onBack={noop} /> : null}
    </Screen>
  );
}
