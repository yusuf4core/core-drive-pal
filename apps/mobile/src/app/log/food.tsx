import { t as tx } from "@/lib/i18n";
import { searchCatalogue, searchOff } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { isBodyResponse } from "@4core/core/body-response";
import { mealIdeasShown } from "@4core/core/diet";
import { userProfileFromRow } from "@4core/core/game-replay";
import { mealIdeas } from "@4core/core/meal-ideas";
import { describeFromSearch, openedFrom, quickAddStartName } from "@4core/core/ai-logging";
import { stackBesideFigure } from "@4core/core/display";
import { UK_FOODS, addLateResults, nutrientsForItem, rankFoodsByName, searchLocalFoods, type FoodItem } from "@4core/core/foods";
import { spaceUnits } from "@4core/core/portion";
import { clockTime, draftFromEntry, entryPortion, draftFromFood, draftToEntry, draftsFromEntries, mealTotals, quickAddDraft, quickAddErrors, recentEntries, slotLabel, slotOf } from "@4core/core/fuel";
import type { LogEntry, MealType, SavedMeal } from "@4core/core/log";
import { onlineManager } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Search, Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, TextInput, useWindowDimensions, View } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { DietIdeasLink } from "@/components/diet/DietIdeasLink";
import { LogDayTag, PastDayMealHint } from "@/components/fuel/DaySelector";
import { MealChips } from "@/components/fuel/MealChips";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useFoodLoggedToast } from "@/components/fuel/useKeepStreakLine";
import { useAiGate } from "@/data/coach";
import { useFoodLog, useFuelActions, useSavedFoods, useSavedMeals } from "@/data/fuel";
import { useProfile } from "@/data/queries";
import { useLogDay, useLoggedTo, useWriteDay, writeAllowed } from "@/lib/fuel-day";
import { FEATURES } from "@/lib/features";
import { openConfirm } from "@/lib/log-draft";
import { db } from "@/lib/supabase";
import { useFormat } from "@/lib/units";
import { kjToKcal } from "@4core/core/units";
import { Button, Chip, ErrorText, firstError, fixed, fonts, radius, SegmentedControl, space, useColours, Text, TextField } from "@/ui";

type Tab = "search" | "quick" | "saved";
type Hit = { food: FoodItem; shared: boolean; entry?: LogEntry };

export default function FoodSheet() {
  // from: "describe" when Describe a meal opened it for a food it could not find (describeFromSearch).
  const params = useLocalSearchParams<{ meal?: MealType; q?: string; tab?: Tab; from?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab ?? "search");
  const [meal, setMeal] = useState<MealType>(params.meal ?? "snacks");
  // The words searched for, carried into Quick add's name when the search found nothing ("Add it yourself").
  const [quickName, setQuickName] = useState("");
  const label = slotLabel(slotOf(meal));
  // The day it logs to: today, or yesterday when opened from Fuel on yesterday (FEATURES.fuelPastDay).
  const day = useLogDay();
  return (
    <SheetScreen title={tx("screens:log.food.addTo", { label })}>
      <LogDayTag day={day} today={localDateKey()} />
      <SegmentedControl options={[{ value: "search", label: tx("screens:log.food.search") }, { value: "quick", label: tx("screens:log.food.quickAdd") }, { value: "saved", label: tx("screens:log.food.saved") }]} value={tab} onChange={setTab} />
      <MealChips value={meal} onChange={setMeal} />
      <PastDayMealHint day={day} today={localDateKey()} />
      {tab === "search" ? <SearchTab meal={meal} initial={params.q ?? ""} day={day} from={openedFrom(params.from) === "describe" ? "describe" : null} onQuickAdd={(name) => { setQuickName(name); setTab("quick"); }} /> : tab === "quick" ? <QuickAddTab meal={meal} initialName={quickName} /> : <SavedTab meal={meal} day={day} />}
    </SheetScreen>
  );
}

// ---------------------------------------------------------------- Search: our saved and recent foods first, then our catalogue, then Open Food Facts

function SearchTab({ meal, initial, day, from, onQuickAdd }: { meal: MealType; initial: string; day: string; from: "describe" | null; onQuickAdd: (name: string) => void }) {
  const c = useColours();
  const [query, setQuery] = useState(initial);
  // Back from Describe a meal, the search becomes one for the food it could not find (describedSearchParams).
  useEffect(() => setQuery(initial), [initial]);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const navigation = useNavigation();
  // iOS drops a focus request while a form sheet is still sliding in, so autoFocus alone never shows the
  // keyboard. Focus once the sheet has landed (with a timer in case the transition event does not come).
  useEffect(() => {
    if (initial) return;
    const focus = () => input.current?.focus();
    const timer = setTimeout(focus, 450);
    const off = navigation.addListener("transitionEnd" as never, focus);
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [initial, navigation]);
  const food = useFoodLog();
  const savedFoods = useSavedFoods();
  // reached: our catalogue answered (Describe a meal needs the same back end, so it is offered only then).
  const [remote, setRemote] = useState<{ q: string; items: FoodItem[]; state: "idle" | "loading" | "done" | "offline"; reached: boolean }>({ q: "", items: [], state: "idle", reached: false });
  const q = query.trim().toLowerCase();

  const recents = useMemo(() => recentEntries(food.data ?? [], 30), [food.data]);
  const local = useMemo((): Hit[] => {
    const match = (s: string) => q.split(/\s+/).every((t) => s.toLowerCase().includes(t));
    const hits: Hit[] = [];
    for (const e of recents) if (!q || match(`${e.name} ${e.brand ?? ""}`)) hits.push({ entry: e, shared: false, food: { id: e.foodId ?? e.id, name: e.name, ...(e.brand ? { brand: e.brand } : {}), servingLabel: e.servingLabel, servingGrams: 100, per100g: e.nutrients } });
    for (const f of savedFoods.data ?? []) if (!q || match(`${f.name} ${f.brand ?? ""} ${f.barcode ?? ""}`)) hits.push({ food: f, shared: false });
    return q ? rankFoodsByName(q, hits.map((h) => ({ ...h, name: h.food.name }))).slice(0, 12) : hits.slice(0, 8);
  }, [q, recents, savedFoods.data]);

  useEffect(() => {
    if (!q) return;
    const ctrl = new AbortController();
    setRemote({ q, items: [], state: "loading", reached: false });
    const t = setTimeout(async () => {
      const names = new Set(local.map((h) => h.food.name.toLowerCase()));
      const fresh = (list: FoodItem[]) => list.filter((f) => !names.has(f.name.toLowerCase()) && (names.add(f.name.toLowerCase()), true));
      // Names that answer the search come first (rankFoodsByName): a wider page of the catalogue is read so a brand
      // match ("Greggs" for "egg") does not crowd out the foods themselves, then the best 12 are kept.
      let catalogue: FoodItem[];
      let reached = true;
      try {
        catalogue = rankFoodsByName(q, await searchCatalogue(db, q, 40)).slice(0, 12);
      } catch {
        catalogue = searchLocalFoods(q).slice(0, 12);
        reached = false;
      }
      if (ctrl.signal.aborted) return;
      const ours = fresh(catalogue);
      setRemote({ q, items: ours, state: "loading", reached });
      try {
        const off = await searchOff(q, { signal: ctrl.signal, timeoutMs: 6000 });
        // Open Food Facts answers later: its rows go under ours, never above a row already on screen (addLateResults).
        if (!ctrl.signal.aborted) setRemote({ q, items: addLateResults(q, ours, fresh(off)).slice(0, 30), state: "done", reached });
      } catch {
        if (!ctrl.signal.aborted) setRemote({ q, items: ours, state: "offline", reached });
      }
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, local]);

  const open = (h: Hit) => openConfirm({ drafts: [h.entry ? draftFromEntry(h.entry, "search") : draftFromFood(h.food, "search", { shared: h.shared })], meal, date: day });
  const { data: profile } = useProfile();
  const response = isBodyResponse(profile?.body_response) ? profile.body_response : null;
  const ideas = useMemo(() => (response && mealIdeasShown(response) && profile ? mealIdeas(response, userProfileFromRow(profile).diet) : null), [response, profile]);
  const staples = UK_FOODS.slice(0, 12).map((f): Hit => ({ food: f, shared: true }));
  const results: Hit[] = q ? (remote.q === q ? remote.items.map((f) => ({ food: f, shared: !f.id.startsWith("saved:") })) : []) : staples;
  const ai = useAiGate();
  const online = useSyncExternalStore(onlineManager.subscribe.bind(onlineManager), () => onlineManager.isOnline());
  const offerDescribe = !!q && describeFromSearch({ query: q, results: results.length + local.length, searching: remote.state === "loading", describeOn: FEATURES.describeMeal, online: online && remote.reached, from });

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 48, borderRadius: radius.inner, backgroundColor: c.surface2, paddingHorizontal: space.md }}>
        <Search size={18} color={c.textMuted} />
        <TextInput ref={input} accessibilityLabel={tx("screens:log.food.searchFood")} placeholder={tx("screens:log.food.searchChickenPretTescoOats")} placeholderTextColor={c.textMuted} value={query} onChangeText={setQuery} clearButtonMode="while-editing" autoCorrect={false} returnKeyType="search" style={{ flex: 1, color: c.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: space.md }} />
      </View>
      {local.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{q ? tx("screens:log.food.yourFoods") : tx("screens:log.food.recentAndSaved")}</SectionLabel>
          {local.map((h) => <FoodHit key={`l-${h.food.id}-${h.entry?.id ?? ""}`} hit={h} onPress={() => open(h)} />)}
        </View>
      ) : null}
      {!q && ideas ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{ideas.title}</SectionLabel>
          {ideas.foods.map((f) => <FoodHit key={`i-${f.id}`} hit={{ food: f, shared: true }} onPress={() => open({ food: f, shared: true })} />)}
          {ideas.empty ? <Text tone="muted">{ideas.empty}</Text> : null}
          {FEATURES.dietSetting ? <DietIdeasLink diet={profile?.diet} onPress={() => router.push("/log/diet")} /> : null}
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        <SectionLabel right={q ? <Chip label={remote.state === "offline" ? tx("screens:log.food.ourFoodsOnly") : tx("screens:log.food.openFoodFactsUk")} /> : undefined}>{q ? tx("screens:log.food.results") : tx("screens:log.food.ukStaples")}</SectionLabel>
        {results.map((h) => <FoodHit key={`r-${h.food.id}`} hit={h} onPress={() => open(h)} />)}
        {q && remote.state === "loading" ? <ActivityIndicator color={c.accentText} style={{ paddingVertical: space.md }} /> : null}
        {q && remote.state !== "loading" && results.length === 0 && local.length === 0 ? (
          offerDescribe ? (
            // A few words that match no one food read as a meal: Describe a meal finds each food in it, words carried over.
            <View style={{ gap: space.sm }}>
              <Text tone="muted">{tx("fuel:foodSearch.describeInstead")}</Text>
              <Button label={tx("fuel:foodSearch.describeButton")} variant="secondary" onPress={() => ai(`/log/describe?kind=meal&meal=${meal}&from=search&text=${encodeURIComponent(query.trim())}`)} />
            </View>
          ) : from === "describe" ? (
            // Opened from Describe a meal for a food it could not find: said plainly, with the way to add it yourself.
            <View style={{ gap: space.sm }}>
              <Text tone="muted">{tx("fuel:foodSearch.notInDatabase")}</Text>
              <Button label={tx("screens:log.food.quickAdd")} variant="secondary" onPress={() => onQuickAdd(quickAddStartName(query))} />
            </View>
          ) : <Text tone="muted">{tx("screens:log.food.noMatchesTryABroader")}</Text>
        ) : null}
        {remote.state === "offline" ? <Text variant="caption" tone="muted">{tx("screens:log.food.openFoodFactsDidNot")}</Text> : null}
      </View>
    </View>
  );
}

function FoodHit({ hit, onPress }: { hit: Hit; onPress: () => void }) {
  const fmt = useFormat();
  const c = useColours();
  const n = hit.entry ? hit.entry.nutrients : nutrientsForItem(hit.food, "serving", 1);
  const portion = hit.entry ? entryPortion(hit.entry) : spaceUnits(hit.food.servingLabel);
  // At accessibility text sizes the figures go under the name, so the name keeps the full width (stackBesideFigure).
  const stacked = stackBesideFigure(useWindowDimensions().fontScale);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={tx("screens:log.food.gramsProtein", { name: hit.food.name, portion, energy: fmt.energy(n.kcal), protein: n.protein })} style={({ pressed }) => [{ minHeight: 56, flexDirection: stacked ? "column" : "row", alignItems: stacked ? "stretch" : "center", gap: stacked ? space.xs : space.md, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
      <View style={stacked ? undefined : { flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={stacked ? undefined : 2}>{hit.food.name}</Text>
        <Text variant="caption" tone="muted" numberOfLines={stacked ? undefined : 1}>{hit.food.brand ? `${hit.food.brand} · ` : ""}{portion}</Text>
      </View>
      <View style={stacked ? { flexDirection: "row", flexWrap: "wrap", columnGap: space.md } : { alignItems: "flex-end" }}>
        <Text variant="data" style={{ fontSize: 14 }}>{fmt.energy(n.kcal)}</Text>
        <Text variant="data" tone="accent" style={{ fontSize: 14 }}>{tx("fuel:foodSearch.protein", { grams: n.protein })}</Text>
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------- Quick add: calories, optional macros and name, no food needed

function QuickAddTab({ meal, initialName = "" }: { meal: MealType; initialName?: string }) {
  const writeDay = useWriteDay();
  const loggedTo = useLoggedTo();
  const actions = useFuelActions();
  const loggedToast = useFoodLoggedToast();
  const [form, setForm] = useState({ name: initialName, kcal: "", protein: "", carbs: "", fat: "" });
  // The submit count: 0 until the first try, then raised on each, so the same error is said again.
  const [tried, setTried] = useState(0);
  const fmt = useFormat();
  // Typed in kJ when the member uses kJ: the log is always kcal.
  const inKcal = { ...form, kcal: fmt.units.energy === "kj" && form.kcal.trim() && Number.isFinite(Number(form.kcal)) ? String(Math.round(kjToKcal(Number(form.kcal)))) : form.kcal };
  const errors = quickAddErrors(inKcal);
  // Energy first, then the macros line: only the first error is said on Add.
  const first = firstError([errors.kcal, errors.macros]);
  const set = (k: keyof typeof form) => (t: string) => setForm((f) => ({ ...f, [k]: t }));
  const mealLabel = slotLabel(slotOf(meal));
  const add = () => {
    setTried((n) => n + 1);
    const draft = quickAddDraft(inKcal);
    if (!draft) return;
    const log = (date: string) => {
      const entry = draftToEntry(draft, { id: randomUUID(), date, time: clockTime(new Date()), meal });
      // Fuel past day: “today’s Snacks” from + Log opened while Fuel shows an earlier day; else the meal, as on main.
      // The toast and streak line as on main (useFoodLoggedToast), told the day really written.
      const label = loggedTo(mealLabel, date);
      actions.logFood([entry], [], loggedToast({ names: [entry.name], kinds: [entry.kind], label, loggedOn: entry.date, ids: [entry.id] }));
      router.dismissAll();
    };
    // Fuel past day: a sheet opened for yesterday keeps that day, and if midnight closed it while the sheet was open,
    // it offers the new yesterday instead. A sheet opened for today writes today as read now, as on main.
    const date = writeDay();
    if (writeAllowed(date, log)) log(date);
  };
  const numeric = { keyboardType: "decimal-pad" as const, returnKeyType: "next" as const };
  // Energy's example reads as an example (“For example, 450”, as the app’s other examples), so an empty box never looks filled in while Add is off.
  return (
    <View style={{ gap: space.md }}>
      <TextField label={tx("screens:log.food.energy", { energyUnit: fmt.energyUnit })} value={form.kcal} onChangeText={set("kcal")} {...numeric} error={tried ? errors.kcal : null} attempt={tried} quiet={first !== 0} autoFocus placeholder={tx("fuel:quickAdd.energyExample", { value: fmt.units.energy === "kj" ? "1900" : "450" })} />
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <View style={{ flex: 1 }}><TextField label={tx("screens:log.food.proteinG")} value={form.protein} onChangeText={set("protein")} {...numeric} placeholder={tx("screens:log.food.optional")} /></View>
        <View style={{ flex: 1 }}><TextField label={tx("screens:log.food.carbsG")} value={form.carbs} onChangeText={set("carbs")} {...numeric} placeholder={tx("screens:log.food.optional")} /></View>
        <View style={{ flex: 1 }}><TextField label={tx("screens:log.food.fatG")} value={form.fat} onChangeText={set("fat")} {...numeric} placeholder={tx("screens:log.food.optional")} /></View>
      </View>
      <ErrorText attempt={tried} quiet={first !== 1}>{tried ? errors.macros : null}</ErrorText>
      <TextField label={tx("screens:log.food.nameOptional")} value={form.name} onChangeText={set("name")} placeholder={tx("screens:log.food.postRunShake")} returnKeyType="done" onSubmitEditing={add} />
      <Button label={tx("screens:log.food.addTo", { label: mealLabel })} onPress={add} disabled={!form.kcal.trim()} />
    </View>
  );
}

// ---------------------------------------------------------------- Saved meals

function SavedTab({ meal, day }: { meal: MealType; day: string }) {
  const fmt = useFormat();
  const c = useColours();
  const saved = useSavedMeals();
  const actions = useFuelActions();
  const meals = saved.data ?? [];
  const open = (m: SavedMeal) => openConfirm({ drafts: draftsFromEntries(m.items, "saved-meal"), meal, date: day });
  if (!meals.length) return <Text tone="muted">{tx("screens:log.food.noSavedMealsYetIn")}</Text>;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" tone="muted">{tx("screens:log.food.swipeLeftToDelete")}</Text>
      {meals.map((m) => {
        const t = mealTotals(m.items);
        return (
          <ReanimatedSwipeable key={m.id} overshootRight={false} rightThreshold={40} renderRightActions={() => (
            <Pressable onPress={() => actions.deleteMeal(m)} accessibilityRole="button" accessibilityLabel={tx("screens:log.food.delete", { name: m.name })} style={{ width: 80, marginStart: space.sm, borderRadius: radius.inner, backgroundColor: c.dangerSolid, alignItems: "center", justifyContent: "center", gap: 2 }}>
              <Trash2 size={18} color={fixed.white} />
              <Text variant="caption" style={{ color: fixed.white }}>{tx("screens:log.food.delete2")}</Text>
            </Pressable>
          )}>
            <Pressable onPress={() => open(m)} accessibilityRole="button" accessibilityLabel={tx("screens:log.food.items", { name: m.name, count: m.items.length, energy: fmt.energy(t.kcal) })} accessibilityActions={[{ name: "delete", label: tx("screens:log.food.delete2") }]} onAccessibilityAction={() => actions.deleteMeal(m)} style={({ pressed }) => [{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong">{m.name}</Text>
                <Text variant="caption" tone="muted">{tx("screens:log.food.mealSummary", { count: m.items.length, energy: fmt.energy(t.kcal), protein: t.protein })}</Text>
              </View>
              <Text variant="label" tone="accent">{tx("screens:log.food.log")}</Text>
            </Pressable>
          </ReanimatedSwipeable>
        );
      })}
    </View>
  );
}
