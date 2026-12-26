// The AI coach: a chat with streamed replies, the saved history, uses left today and starter questions. Every reply
// was checked on the server (safety rules and moderation) before any of it arrived. Plan changes are only made when
// the member taps Apply, and each says why. Not a tab: opened from the round button on each tab, or the Log sheet.
import type { CoachMessage } from "@4core/api";
import { applyPlanChange, COACH_MESSAGE_MAX, CRISIS_HELP, EATING_HELP, planChangeTitle, starterQuestions, usesLeftText, type PlanChange, type SupportKind } from "@4core/core/coach";
import { minimalBackButton, stackBesideFigure } from "@4core/core/display";
import { exerciseById } from "@4core/core/exercises";
import { formatDate, weekdayName } from "@4core/core/i18n";
import { WEEKDAY_SHORT } from "@4core/core/plan-editor";
import { goalConfigOf } from "@4core/api";
import { ageOn } from "@4core/core/game-replay";
import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { Ellipsis, Mic, Square } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, ActivityIndicator, Alert, FlatList, Linking, Platform, Pressable, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CapNote } from "@/components/coach/CapNote";
import { CoachPlusCard } from "@/components/plus/PlusOffers";
import { usePlusOffer } from "@/lib/plus-offers";
import { FREE_AI_USES_A_DAY } from "@4core/core/plus";
import { useAskCoach, useClearCoach, useCoachMessages, useCoachStatus, useMarkApplied, type LiveReply } from "@/data/coach";
import { useSaveCustomPlan } from "@/data/library";
import { useActivePlan, useProfile } from "@/data/queries";
import { choose } from "@/lib/choose";
import { haptic } from "@/lib/haptics";
import { chatScroller, chatSignature, revealOffset } from "@/lib/chat-scroll";
import { useReduceMotion } from "@/lib/motion";
import { t } from "@/lib/i18n";
import { useDictation } from "@/lib/speech";
import { BODY_MAX_FONT_SCALE, Button, fonts, IconButton, KeyboardAvoidingView, radius, Send, space, Text, useAnnounce, useColours, useKeyboardOpen, useToast } from "@/ui";
import { spokenLine } from "@4core/core/spoken-text";

type Row = { key: string; role: "member" | "coach"; body: string; changes: PlanChange[]; applied: number[]; support: SupportKind | null; messageId: string | null; writing: boolean };

const rowsOf = (saved: readonly CoachMessage[], live: LiveReply | null): Row[] => {
  const rows: Row[] = saved.map((m) => ({ key: m.id, role: m.role, body: m.body, changes: m.planChanges, applied: m.applied, support: m.support, messageId: m.id, writing: false }));
  if (live) {
    rows.push({ key: "live-q", role: "member", body: live.question, changes: [], applied: [], support: null, messageId: null, writing: false });
    rows.push({ key: "live-a", role: "coach", body: live.text, changes: live.changes, applied: [], support: live.support, messageId: null, writing: !live.done });
  }
  return rows;
};

export default function CoachScreen() {
  const c = useColours();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { fontScale } = useWindowDimensions();
  const stackHeader = stackBesideFigure(fontScale);
  const status = useCoachStatus();
  const messages = useCoachMessages();
  const clear = useClearCoach();
  const coach = useAskCoach();
  const list = useRef<FlatList<Row>>(null);
  const rows = rowsOf(messages.data ?? [], coach.live);
  const reduceMotion = useReduceMotion();
  // One place decides where the chat scrolls (chatScroller), so two scrolls never fight: the chat follows its newest
  // content to the end, a new change card included once it is laid out; a refused change's reason is brought fully into
  // view above the message bar, and the end does not pull it away until new content arrives. Without animation under
  // Reduce Motion. Both scrolls work from the laid-out screen on the next frame (the list's own row heights lag a card
  // that has just grown): the end is the scroll view's own, and a reason is measured where it is.
  // Made once and kept (state, not a ref, so the React Compiler can still compile this screen).
  const [scroller] = useState(chatScroller);
  scroller.seen(chatSignature(rows));
  const scrollY = useRef(0);
  const scrollNow = () => {
    if (scroller.next() === "end") requestAnimationFrame(() => list.current?.getNativeScrollRef()?.scrollToEnd({ animated: !reduceMotion }));
  };
  const bringIntoView = (line: Line) =>
    requestAnimationFrame(() => {
      const scroll = list.current?.getNativeScrollRef();
      if (!line || !scroll) return;
      scroll.measureInWindow((_x, listTop, _w, listHeight) =>
        line.measureInWindow((_lx, top, _lw, height) => {
          const y = revealOffset({ listTop, listBottom: listTop + listHeight, top, bottom: top + height, offset: scrollY.current, margin: space.md });
          if (y !== null) scroll.scrollTo({ y, animated: !reduceMotion });
        }),
      );
    });
  const capped = coach.problem?.code === "cap" || (status.data ? status.data.left === 0 : false);
  const resetsAt = coach.problem?.resetsAt ?? status.data?.resetsAt ?? null;
  // A free adult at the free limit may see one small 4Core Plus card under the coach's line (core decides:
  // plus-offers.ts). Under 18s, Plus members at 40, and a day whose one prompt is used get the line only.
  const plus = usePlusOffer("coachLimit", capped && (status.data?.cap ?? FREE_AI_USES_A_DAY) <= FREE_AI_USES_A_DAY);

  // Refusals other than the cap are short notes; the cap stays on screen instead. The words are always a member's
  // (useAskCoach passes them through memberMessage).
  useEffect(() => {
    if (coach.problem && coach.problem.code !== "cap") toast(coach.problem.message, "error");
  }, [coach.problem, toast]);

  // A screen reader hears the coach's reply once, when it has finished arriving, not word by word.
  const live = coach.live;
  const said = useRef(false);
  const [reply, setReply] = useState<{ words: string; n: number } | null>(null);
  useEffect(() => {
    if (!live) {
      said.current = false;
      return;
    }
    if (!live.done || !live.text || said.current) return;
    said.current = true;
    setReply((last) => ({ words: t("screens:squadCoachAccess.coachReply", { body: live.text }), n: (last?.n ?? 0) + 1 }));
  }, [live]);
  const { region: spoken } = useAnnounce(reply?.words, { attempt: reply?.n });

  const menu = () => choose(undefined, [{
    label: t("coach:screen.clear"),
    destructive: true,
    onPress: () => Alert.alert(t("coach:screen.clearTitle"), t("coach:screen.clearBody"), [
      { text: t("coach:consent.notNow"), style: "cancel" },
      { text: t("coach:screen.clear"), style: "destructive", onPress: () => clear.mutate(undefined, { onSuccess: () => toast(t("coach:screen.cleared")), onError: () => toast(t("errors:coach.notSaved"), "error") }) },
    ], { cancelable: true }),
  }]);

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: t("coach:screen.title"), headerBackButtonDisplayMode: minimalBackButton(fontScale) ? "minimal" : "default", headerRight: rows.length ? () => <IconButton icon={<Ellipsis size={20} color={c.text} />} label={t("coach:screen.options")} variant="plain" size={36} onPress={menu} /> : undefined }} />
      {/* At accessibility text sizes the uses left go under the line, so the line takes the full width. Both layouts set
          every flex value, so a change of text size while the screen is open leaves nothing stale. */}
      <View style={{ flexDirection: stackHeader ? "column" : "row", justifyContent: "space-between", alignItems: stackHeader ? "flex-start" : "center", gap: stackHeader ? space.xs : space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Text variant="caption" tone="muted" style={{ flexGrow: stackHeader ? 0 : 1, flexShrink: 1, flexBasis: stackHeader ? "auto" : 0 }}>{t("coach:screen.notAdvice")}</Text>
        {status.data ? <Text variant="label" accessibilityLiveRegion="polite" style={{ color: status.data.left ? c.accentText : c.textMuted }}>{usesLeftText(status.data.left)}</Text> : null}
      </View>
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={scrollNow}
        // The list's own height settles after the screen opens (the header and message bar lay out), so a scroll to
        // the end made before that stopped short of it; the end is followed again when the list's frame changes.
        onLayout={scrollNow}
        onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
        contentContainerStyle={{ padding: space.lg, gap: space.md, flexGrow: 1 }}
        renderItem={({ item }) => <Bubble row={item} onRefused={scroller.reveal} onReason={bringIntoView} onLaidOut={scrollNow} />}
        // At the limit, the coach's line and the Plus card are the conversation's last items: they scroll with it.
        ListFooterComponent={capped && resetsAt ? <CapNote resetsAt={resetsAt} cap={status.data?.cap} offer={plus.show ? <CoachPlusCard onNotNow={plus.notNow} /> : null} /> : undefined}
        ListEmptyComponent={messages.isPending ? <ActivityIndicator color={c.accentText} /> : <Starters onPick={(q) => void coach.ask(q)} disabled={capped || coach.busy} />}
      />
      {capped && resetsAt ? <View style={{ height: insets.bottom }} /> : <Composer bottom={insets.bottom} busy={coach.busy} onSend={(q) => void coach.ask(q)} onStop={coach.stop} />}
      {spoken}
    </KeyboardAvoidingView>
  );
}

function Starters({ onPick, disabled }: { onPick: (q: string) => void; disabled: boolean }) {
  const c = useColours();
  return (
    <View style={{ gap: space.md, paddingTop: space.md }}>
      <Text>{t("coach:screen.intro")}</Text>
      <Text tone="muted">{t("coach:screen.introStrava")}</Text>
      <Text variant="section" tone="muted" accessibilityRole="header">{t("coach:screen.startersTitle")}</Text>
      {starterQuestions().map((q) => (
        <Pressable key={q} disabled={disabled} onPress={() => onPick(q)} accessibilityRole="button" accessibilityLabel={q}
          style={({ pressed }) => ({ alignSelf: "flex-start", maxWidth: "90%", paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: pressed ? c.pressed : "transparent", opacity: disabled ? 0.5 : 1 })}>
          <Text variant="label">{q}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type Line = ComponentRef<typeof View> | null;
type Scrolls = { onRefused: () => void; onReason: (line: Line) => void; onLaidOut: () => void };

function Bubble({ row, onRefused, onReason, onLaidOut }: { row: Row } & Scrolls) {
  const c = useColours();
  const mine = row.role === "member";
  return (
    <View style={{ alignItems: mine ? "flex-end" : "flex-start", gap: space.sm }}>
      <View
        accessible
        accessibilityLabel={`${mine ? t("coach:screen.you") : t("coach:screen.coach")}: ${row.body || t("coach:screen.thinking")}`}
        style={{ maxWidth: "88%", paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.inner, borderBottomEndRadius: mine ? 6 : radius.inner, borderBottomStartRadius: mine ? radius.inner : 6, backgroundColor: mine ? c.accent : c.surface2 }}
      >
        {row.body ? <Text style={{ color: mine ? c.onAccent : c.text }}>{row.body}</Text> : <ActivityIndicator color={c.accentText} accessibilityLabel={t("coach:screen.thinking")} />}
      </View>
      {row.support ? <Help kind={row.support} /> : null}
      {row.changes.length && !row.writing ? <PlanChanges row={row} onRefused={onRefused} onReason={onReason} onLaidOut={onLaidOut} /> : null}
    </View>
  );
}

/** Where to find help: shown with the coach's kind reply to signs of an eating disorder or of self-harm. */
function Help({ kind }: { kind: SupportKind }) {
  const c = useColours();
  const list = kind === "eating" ? EATING_HELP : CRISIS_HELP;
  return (
    <View style={{ width: "88%", gap: space.sm, padding: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.borderStrong }}>
      <Text variant="bodyStrong" accessibilityRole="header">{t("coach:help.title")}</Text>
      {list.map((h) => (
        <Pressable key={h.name} onPress={() => void Linking.openURL(h.url)} accessibilityRole="link" accessibilityLabel={spokenLine(h.name, h.how)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <Text variant="label" style={{ color: c.accentText }}>{h.name}</Text>
          <Text variant="caption" tone="muted">{h.how}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function PlanChanges({ row, onRefused, onReason, onLaidOut }: { row: Row } & Scrolls) {
  const c = useColours();
  const toast = useToast();
  const plan = useActivePlan();
  const profile = useProfile();
  const save = useSaveCustomPlan();
  const mark = useMarkApplied();
  const [applied, setApplied] = useState<number[]>(row.applied);
  // Why a change could not be made, shown on its own card (a toast would cover the card and its button). Cleared when
  // the plan or the suggestions change: another change applied may let it through now, so Apply is tried afresh.
  const [refused, setRefused] = useState<Record<number, string>>({});
  // Each reason's line, and which one a refusal is waiting to show once it is laid out.
  const lines = useRef<Record<number, Line>>({});
  const showWhenLaidOut = useRef<number | null>(null);
  const prog = plan.data?.programme ?? null;
  useEffect(() => setRefused({}), [prog, row.changes]);
  const name = (id: string) => exerciseById(id)?.name ?? id;
  const dayName = (label: string) => weekdayName(WEEKDAY_SHORT.indexOf(label as never) + 1);
  const age = ageOn(profile.data?.date_of_birth ?? null, Date.now());

  const apply = (change: PlanChange, i: number) => {
    if (!prog || !plan.data) return toast(t("coach:plan.dayGone"), "error");
    // Event plans are rebuilt every week from their own rules: a change here would be lost.
    if (goalConfigOf(plan.data.plan)) return toast(t("coach:plan.eventPlan"), "error");
    const result = applyPlanChange(prog, change, age);
    if (!result.ok) {
      haptic.warning();
      // Told as the toast it replaces was: read out on iOS, and a polite live region on the card's line on Android
      // (announceForAccessibility is deprecated there from Android 16), so neither platform hears it twice.
      if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(result.reason);
      // The end stops pulling. The same line again is not laid out again, so it is brought into view now; a new or
      // different one (keyed by its words, so it is laid out afresh even at the same height) once it is laid out.
      onRefused();
      if (refused[i] === result.reason) onReason(lines.current[i] ?? null);
      else showWhenLaidOut.current = i;
      return setRefused((r) => ({ ...r, [i]: result.reason }));
    }
    save.mutate({ programme: result.programme, opened: prog, preferences: plan.data.plan.preferences ?? null }, {
      onSuccess: () => {
        haptic.success();
        setRefused({});
        const next = [...applied, i];
        setApplied(next);
        if (row.messageId) mark.mutate({ id: row.messageId, applied: next });
        toast(t("coach:plan.appliedToast"));
      },
      onError: () => toast(t("coach:plan.notApplied"), "error"),
    });
  };

  return (
    <View style={{ width: "88%", gap: space.sm }} onLayout={onLaidOut}>
      <Text variant="section" tone="muted" accessibilityRole="header">{t("coach:screen.planTitles", { count: row.changes.length })}</Text>
      {row.changes.map((change, i) => {
        const done = applied.includes(i);
        return (
          <View key={i} style={{ gap: space.sm, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
            <Text variant="bodyStrong">{planChangeTitle(prog, change, name, dayName)}</Text>
            <Text variant="caption" tone="muted">{t("coach:plan.why", { why: change.why })}</Text>
            {done ? <Text variant="label" style={{ color: c.accentText }}>{t("coach:plan.applied")}</Text> : <Button label={t("coach:plan.apply")} variant="secondary" loading={save.isPending} onPress={() => apply(change, i)} />}
            {!done && refused[i] ? (
              <View key={refused[i]} ref={(v) => { lines.current[i] = v; }} onLayout={() => { if (showWhenLaidOut.current !== i) return; showWhenLaidOut.current = null; onReason(lines.current[i] ?? null); }}>
                <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">{refused[i]}</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function Composer({ bottom, busy, onSend, onStop }: { bottom: number; busy: boolean; onSend: (q: string) => void; onStop: () => void }) {
  const c = useColours();
  const toast = useToast();
  const keyboard = useKeyboardOpen();
  const [body, setBody] = useState("");
  const dictation = useDictation(setBody);
  // A multiline field keeps the height it grew to at a larger text size after the size goes back down. A new field for
  // each text size starts from its content again (the words are kept: they live here, not in the field).
  const { fontScale } = useWindowDimensions();
  useEffect(() => {
    if (dictation.error) toast(dictation.error, "error");
  }, [dictation.error, toast]);
  const send = () => {
    const q = body.trim();
    if (!q || busy) return;
    if (dictation.listening) dictation.stop();
    setBody("");
    onSend(q);
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: keyboard ? space.sm : Math.max(bottom, space.md), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg }}>
      <IconButton
        icon={dictation.listening ? <Square size={18} color={c.onAccent} /> : <Mic size={20} color={c.text} />}
        label={dictation.listening ? t("coach:screen.dictateStop") : t("coach:screen.dictate")}
        variant={dictation.listening ? "accent" : "plain"}
        onPress={() => (dictation.listening ? dictation.stop() : void dictation.start())}
      />
      <TextInput
        key={fontScale}
        testID="coach-input"
        value={body}
        onChangeText={setBody}
        accessibilityLabel={t("coach:screen.placeholder")}
        placeholder={dictation.listening ? t("coach:screen.listening") : t("coach:screen.placeholder")}
        placeholderTextColor={c.textMuted}
        maxLength={COACH_MESSAGE_MAX}
        multiline
        maxFontSizeMultiplier={BODY_MAX_FONT_SCALE}
        style={{ flex: 1, minHeight: 48, maxHeight: 140, borderRadius: radius.inner, backgroundColor: c.surface2, color: c.text, paddingHorizontal: space.lg, paddingTop: 13, paddingBottom: 13, fontFamily: fonts.body, fontSize: 16 }}
      />
      {busy ? (
        <IconButton icon={<Square size={18} color={c.onAccent} />} label={t("coach:screen.stop")} variant="accent" onPress={onStop} />
      ) : (
        <IconButton icon={<Send size={20} color={c.onAccent} />} label={t("coach:screen.send")} variant="accent" disabled={!body.trim()} onPress={send} />
      )}
    </View>
  );
}
