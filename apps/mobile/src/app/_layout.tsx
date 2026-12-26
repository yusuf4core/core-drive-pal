// First: the language files, and the member’s language, before any screen draws.
import { t, useLanguage } from "@/lib/i18n";
import { LanguageSync } from "@/lib/language";
import { parseFriendCode } from "@4core/core/squad";
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, useNavigationContainerRef, usePathname, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, useEffect, useRef } from "react";
import { ActivityIndicator, LogBox, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { NoProfileError } from "@4core/api";
import { nextSignedInStep, signedInLookupFailed } from "@4core/core/onboarding-flow";
import { deepLinkBase, deepLinkRoute } from "@4core/core/deep-links";
import { ErrorScreen } from "@/components/ErrorScreen";
import { LaunchCover } from "@/components/LaunchCover";
import { Celebrations } from "@/components/celebrate/Celebrations";
import { PlayFair } from "@/components/PlayFair";
import { GoalPlanSync } from "@/components/train/GoalPlanSync";
import { LiveWorkoutSync } from "@/components/LiveWorkoutSync";
import { HomeWidgetSync } from "@/components/HomeWidgetSync";
import { clearHomeWidget, watchHomeWidget } from "@/lib/home-widget";
import { setRootStateReader, setSummaryReader } from "@/lib/home-link";
import { clearFinished, getFinished, getLive } from "@/lib/live-workout";
import { getGpsRun, getRunFinished } from "@/lib/gps-recorder";
import type { NavState } from "@4core/core/home-link";
// Also defines the background location task, which must exist before the OS delivers any fix.
import { GpsSessionSync } from "@/components/GpsSessionSync";
import { PhotoReminderSync } from "@/components/PhotoReminderSync";
import { TimeZoneSync } from "@/components/TimeZoneSync";
import { useGettingStartedState } from "@/data/getting-started";
import { useActivePlan, useProfile } from "@/data/queries";
import { signedInReads } from "@/lib/offline-reads";
import { loadMusic } from "@/lib/music";
import { useAnalyticsConsentSync } from "@/lib/analytics-sync";
import { usePurchasesSync } from "@/data/plus";
import { withMonitoring } from "@/lib/monitoring";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AdvancedModeSync } from "@/lib/advanced-mode";
import { clearExportFiles } from "@/lib/export-files";
import { DisplayProvider, useDisplay } from "@/lib/display";
import { PrefsSync, usePrefs, usePrefsReady } from "@/lib/prefs";
import { ScreenTracker, ShakeToReport } from "@/lib/shake";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { OnboardingProvider, useOnboarding } from "@/lib/onboarding";
import { QueryProvider } from "@/lib/query";
import { useSaveOnboarding } from "@/lib/use-save-onboarding";
import { OptionSheetHost } from "@/ui/OptionSheet";
import { space, Text, ToastInSheet, ToastProvider, useAppFonts, useColours, useScheme, type Colours } from "@/ui";
import { crumb, crumbRoute } from "@/lib/breadcrumbs";
import { takePendingLink, usePendingLink } from "@/lib/pending-link";
import { usePush } from "@/lib/push";
import { FEATURES } from "@/lib/features";

void SplashScreen.preventAutoHideAsync();

// Where each signed-in step lives, and the first route segment that counts as being there.
const STEP_ROUTES = {
  "reset-password": { href: "/reset-password", segment: "reset-password" },
  // A new Google or Apple account finishes its profile in the onboarding questions, signed in.
  profile: { href: "/", segment: "(auth)" },
  username: { href: "/username", segment: "(onboarding)" },
  join: { href: "/join", segment: "(onboarding)" },
  home: { href: "/", segment: "(tabs)" },
} as const;
// React Native warns when a screen goes away as one of its native animations ends. Nothing is wrong and nothing is
// lost, but its banner sits over the tab bar in development builds.
// And when a link opens a page, such as Squad settings, while a sheet is up: the page has to be a modal, or it would
// open behind the sheet. That is what we want, and from Profile it still pushes, so neither presentation is always right.
LogBox.ignoreLogs(["Sending `onAnimatedValueUpdate` with no listeners registered", "has no presentation option, so it is shown as a modal"]);

function sheet(c: Colours, detents: number[]) {
  return {
    presentation: "formSheet" as const,
    sheetAllowedDetents: detents,
    sheetGrabberVisible: true,
    sheetCornerRadius: 32,
    contentStyle: { backgroundColor: c.surface },
  };
}

/** A pushed screen. `back` is the back button's label; screens opened from inside Train name the screen they return to. */
function pushed(c: Colours, back = "Train") {
  return { headerShown: true, headerBackTitle: back, headerTintColor: c.text, headerStyle: { backgroundColor: c.bg }, headerTitleStyle: { color: c.text, fontFamily: "Saira_600SemiBold" }, headerShadowVisible: false };
}

// Presentations that cover the app: iOS reads only what is inside them.
const PRESENTED = new Set(["modal", "fullScreenModal", "formSheet", "pageSheet", "transparentModal", "containedModal", "containedTransparentModal"]);

// Screens that finish their own work and then hand back to the layout.
const PASS_THROUGH = new Set(["auth", "invite", "group"]);

function RootStack() {
  const scheme = useScheme();
  const c = useColours();
  const { session, loading, recovering } = useAuth();
  useAnalyticsConsentSync();
  usePurchasesSync();
  const profile = useProfile();
  const plan = useActivePlan();
  const onboarding = useOnboarding();
  const segments = useSegments();
  const signedIn = session !== null;
  // The home-screen widget keeps nothing from an account once it is signed out.
  useEffect(() => {
    if (!loading && !signedIn) clearHomeWidget();
  }, [loading, signedIn]);
  // Android: the widget is drawn again after a light or dark switch and when the app comes to the front.
  useEffect(() => watchHomeWidget(), []);
  // A widget tap while the app is open reads where the member is, so it never closes a live screen (lib/home-link.ts).
  const navRef = useNavigationContainerRef();
  useEffect(() => setRootStateReader(() => (navRef.isReady() ? (navRef.getRootState() as NavState | undefined) : undefined)), [navRef]);
  // A finished summary is not live: a widget tap goes to Today from it, and the workout's summary is then cleared as
  // its own Back to Today does (the run screen clears its own as it closes).
  useEffect(
    () =>
      setSummaryReader(
        () => ({ workout: getLive() === null && getFinished() !== null, run: getGpsRun() === null && getRunFinished() !== null }),
        (shown) => {
          if (shown.workout) setTimeout(clearFinished, 400);
        },
      ),
    [],
  );
  // A Google or Apple account with no profile yet (new from Sign in, or the app closed part way) stays signed in and
  // finishes it in onboarding: the "profile" step. Onboarding deletes it for an under 16 or if they stop.
  const noProfile = signedIn && profile.error instanceof NoProfileError;
  // Rebuilding a plan waits for the server's answer from this launch, never the cache on the phone. Never for an
  // account with no profile: there is nothing to rebuild from until onboarding finishes it.
  const planChecked = plan.isSuccess && plan.isFetchedAfterMount && !plan.isFetching && profile.isSuccess;
  const save = useSaveOnboarding(session, { hasPlan: planChecked ? plan.data !== null : undefined });
  // A failed refresh with the last answer kept (no signal) keeps the app as it was: only a read with nothing to go on
  // shows the error screen (signedInLookupFailed in core). No plan kept is nothing to go on: it would rebuild one.
  const lookupFailed = signedIn && !noProfile && signedInLookupFailed(signedInReads(profile, plan));
  // Hold a loading cover until we know where the member belongs, so the wrong screen never flashes.
  const prefsReady = usePrefsReady();
  const reduceAnimations = usePrefs().reduceAnimations;
  const language = usePrefs().language;
  // A member with no username may have skipped it: wait for that answer from the account before choosing a screen.
  const setup = useGettingStartedState();
  const waitingForSetup = signedIn && profile.isSuccess && !profile.data?.username && setup.isPending;
  const booting = loading || !onboarding.ready || !prefsReady || (signedIn && !lookupFailed && !noProfile && (profile.isPending || plan.isPending || waitingForSetup));
  const invite = parseFriendCode(onboarding.pendingInvite ?? "");
  const step =
    signedIn && !booting && !lookupFailed
      ? nextSignedInStep({ recovering, hasProfile: !noProfile, hasPlan: plan.data != null, hasUsername: !!profile.data?.username, usernameLater: setup.data?.state.usernameLater === true, pendingInvite: invite !== null })
      : null;

  // The native splash hands over to LaunchCover, which hides it and fades out once booting is done.

  // The cache saved on the phone decides the first screen straight away (and offline); the server
  // then has the last word once per launch, in case a step was undone elsewhere.
  const uid = session?.user.id ?? null;
  useEffect(() => {
    if (!loading) void loadMusic(uid);
  }, [loading, uid]);
  const { refetch: refetchProfile } = profile;
  const { refetch: refetchPlan } = plan;
  useEffect(() => {
    if (!uid) return;
    void refetchProfile();
    void refetchPlan();
  }, [uid, refetchProfile, refetchPlan]);

  // On every launch and after every change, a signed-in member is sent to their first unfinished step.
  // Each target is asked for once: the router settles in its own time, and asking again on every
  // render loops.
  const here: string = segments[0] ?? "";
  const path = segments.join("/");
  const asked = useRef<string | null>(null);
  useEffect(() => {
    crumbRoute(segments);
    // Keyed on path, the joined segments, so each change is recorded once.
  }, [path]);
  useEffect(() => {
    crumb("guard", { booting, signedIn, step });
  }, [booting, signedIn, step]);
  useEffect(() => {
    if (!step || step === "plan" || PASS_THROUGH.has(here)) {
      asked.current = null;
      return;
    }
    const target = STEP_ROUTES[step];
    const sub = path.split("/")[1];
    const there = step === "home" ? here !== "(auth)" && here !== "(onboarding)" : here === target.segment && (target.segment !== "(onboarding)" || sub === step);
    if (there) {
      asked.current = null;
      return;
    }
    if (asked.current === target.href) return;
    asked.current = target.href;
    crumb("guard:replace", { from: path, to: target.href, step });
    router.replace(target.href);
  }, [step, here, path]);

  // A link that opened the app from closed (+native-intent.tsx) opens once the member is on the tabs. Someone without
  // an account keeps a friend invite with their onboarding answers, as the invite route does.
  const pendingLink = usePendingLink();
  const onTabs = step === "home" && here === "(tabs)";
  // Pushes: this phone's token on the account, and a tapped push opens its screen once the member is on the tabs.
  usePush(signedIn, onTabs);
  const { update: updateOnboarding } = onboarding;
  useEffect(() => {
    if (!pendingLink) return;
    if (!signedIn && !loading && onboarding.ready && pendingLink.kind === "invite") {
      takePendingLink();
      updateOnboarding({ inviteCode: pendingLink.code, step: 0 });
      return;
    }
    if (!onTabs) return;
    const link = takePendingLink();
    if (!link) return;
    crumb("link:open", { kind: link.kind });
    router.navigate(deepLinkBase(link));
    // Once its tab (Squad, or Today for a collection) is showing beneath it, so closing the screen leaves somewhere to be.
    setTimeout(() => router.push(deepLinkRoute(link)), 600);
  }, [pendingLink, onTabs, signedIn, loading, onboarding.ready, updateOnboarding]);

  let cover: ReactNode = null;
  if (lookupFailed) {
    cover = <ErrorScreen error={profile.error ?? plan.error} onRetry={() => void Promise.all([profile.refetch(), plan.refetch()])} />;
  } else if (save.failed) {
    cover = <ErrorScreen title={t("screens:app.layout.couldNotSaveYourPlan")} message={t("screens:app.layout.checkYourConnectionYourAnswers")} onRetry={save.retry} />;
  } else if (!booting && (save.saving || step === "plan")) {
    cover = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg, backgroundColor: c.bg }}>
        <ActivityIndicator color={c.accentText} />
        {save.saving ? <Text tone="muted">{t("screens:app.layout.savingYourPlan")}</Text> : null}
      </View>
    );
  }

  return (
    <>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, statusBarStyle: scheme === "dark" ? "light" : "dark" }}
        // A sheet or modal hides the toast from VoiceOver, so it holds its own copy (ToastInSheet).
        screenLayout={({ children, options }) => (
          <>
            {children}
            {options.presentation && PRESENTED.has(options.presentation) ? <ToastInSheet /> : null}
          </>
        )}
      >
        <Stack.Protected guard={!signedIn || step === "profile"}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        {/* Also open while the step is still being worked out or the plan saves, under the cover, so
            a signed-in member always has a screen: with every group closed the router falls back
            to a link screen, which showed blank or looped. */}
        <Stack.Protected guard={signedIn && (step === null || step === "plan" || step === "username" || step === "join")}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={step === "home"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/appearance" />
          <Stack.Screen name="settings/units" />
          <Stack.Screen name="settings/language" />
          <Stack.Screen name="settings/nutrition" />
          <Stack.Screen name="settings/notifications" />
          <Stack.Screen name="settings/help" />
          <Stack.Screen name="settings/report" options={sheet(c, [1])} />
          <Stack.Screen name="settings/subscription" />
          <Stack.Screen name="plus" options={sheet(c, [1])} />
          <Stack.Screen name="settings/about" />
          <Stack.Screen name="settings/licences" />
          <Stack.Screen name="settings/whats-new" />
          <Stack.Screen name="settings/profile" />
          <Stack.Screen name="settings/plan-answers" />
          <Stack.Screen name="settings/training" />
          <Stack.Screen name="settings/connected" />
          {/* + Log and Fuel open native form sheets. Each step stacks on the last; saving dismisses them all. */}
          <Stack.Screen name="log/index" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="log/food" options={sheet(c, [1])} />
          <Stack.Screen name="log/confirm" options={sheet(c, [1])} />
          <Stack.Screen name="log/scan" options={sheet(c, [1])} />
          <Stack.Screen name="log/copy" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="log/water" options={sheet(c, [0.6, 1])} />
          <Stack.Screen name="log/sleep" options={sheet(c, [0.55, 1])} />
          <Stack.Screen name="log/weight" options={sheet(c, [0.5, 1])} />
          {/* X10: the Diet picker over Log food. Only reachable while FEATURES.dietSetting is on. */}
          <Stack.Screen name="log/diet" options={sheet(c, [1])} />
          <Stack.Screen name="body/index" />
          <Stack.Screen name="body/add" options={sheet(c, [1])} />
          <Stack.Screen name="body/target" options={sheet(c, [1])} />
          <Stack.Screen name="metrics/index" />
          <Stack.Screen name="metrics/[area]" />
          <Stack.Screen name="log/session" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="log/activity" options={sheet(c, [1])} />
          <Stack.Screen name="log/save-meal" options={sheet(c, [0.5, 1])} />
          <Stack.Screen name="log/describe" options={sheet(c, [1])} />
          <Stack.Screen name="coach/consent" options={sheet(c, [1])} />
          <Stack.Screen name="coach/index" options={pushed(c, "Back")} />
          <Stack.Screen name="core/[id]" options={sheet(c, [0.5])} />
          <Stack.Screen name="targets" options={sheet(c, [0.6, 1])} />
          <Stack.Screen name="streak" options={sheet(c, [0.6, 1])} />
          {/* Train: the session and past workouts push with a native header; the logger covers the tabs. */}
          {/* Opened from Train, Today and + Log, so the back button shows no title rather than the wrong one. */}
          <Stack.Screen name="session/[dayId]" options={{ ...pushed(c), headerBackTitle: undefined, headerBackButtonDisplayMode: "minimal" }} />
          <Stack.Screen name="timer/[dayId]" options={{ ...pushed(c), gestureEnabled: false }} />
          {/* The intervals timer (FEATURES.cardioIntervals): the route redirects home while the flag is off. */}
          <Stack.Screen name="intervals/index" options={pushed(c, "Back")} />
          <Stack.Screen name="workout/[id]" options={pushed(c)} />
          <Stack.Screen name="why-plan" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="logger/index" options={{ presentation: "fullScreenModal", gestureEnabled: false, statusBarStyle: "light" }} />
          <Stack.Screen name="logger/swap" options={sheet(c, [0.6, 1])} />
          <Stack.Screen name="exercise/[id]" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="run/index" options={{ presentation: "fullScreenModal", gestureEnabled: false, statusBarStyle: "light" }} />
          <Stack.Screen name="logger/add" options={sheet(c, [1])} />
          <Stack.Screen name="music/apps" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="music/list" options={sheet(c, [0.6, 1])} />
          <Stack.Screen name="share/league" options={sheet(c, [1])} />
          <Stack.Screen name="share/one-on-one" options={sheet(c, [1])} />
          <Stack.Screen name="share/together" options={sheet(c, [1])} />
          <Stack.Screen name="share/[id]" options={sheet(c, [1])} />
          <Stack.Screen name="library/index" options={pushed(c)} />
          <Stack.Screen name="library/[id]" options={pushed(c, "Exercises")} />
          <Stack.Screen name="library/new" options={sheet(c, [1])} />
          <Stack.Screen name="library/pick" options={sheet(c, [1])} />
          <Stack.Screen name="collections/[id]" options={{ ...pushed(c), headerBackButtonDisplayMode: "minimal" }} />
          <Stack.Screen name="templates/index" options={pushed(c)} />
          <Stack.Screen name="templates/[id]" options={pushed(c, "Templates")} />
          <Stack.Screen name="templates/save" options={sheet(c, [0.5, 1])} />
          <Stack.Screen name="plan/index" options={pushed(c)} />
          <Stack.Screen name="plan/event" options={pushed(c, "Back")} />
          <Stack.Screen name="plan/benchmarks" options={pushed(c)} />
          <Stack.Screen name="plan/fine-tune" options={pushed(c)} />
          <Stack.Screen name="plan/answer" options={{ headerShown: false }} />
          <Stack.Screen name="plan/edit" options={pushed(c, "Plans")} />
          <Stack.Screen name="progress/index" options={pushed(c, "Back")} />
          <Stack.Screen name="progress/muscle/[region]" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="how/[topic]" options={sheet(c, [0.5])} />
          <Stack.Screen name="progress/best-lifts" options={sheet(c, [1])} />
          <Stack.Screen name="progress/photos/add" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
          <Stack.Screen name="progress/photos/compare" options={pushed(c, "Progress")} />
          <Stack.Screen name="settings/progress" />
          <Stack.Screen name="settings/body" />
          <Stack.Screen name="settings/squad" />
          <Stack.Screen name="settings/privacy" />
          <Stack.Screen name="settings/shared-links" />
          <Stack.Screen name="settings/account" />
          <Stack.Screen name="settings/email" />
          <Stack.Screen name="settings/password" />
          <Stack.Screen name="squad/add" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="squad/member/[id]" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="squad/report" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="squad/new-post" options={sheet(c, [1])} />
          <Stack.Screen name="squad/post/[id]" options={pushed(c, "Squad")} />
          <Stack.Screen name="squad/chats" options={{ ...pushed(c), headerBackTitle: undefined, headerBackButtonDisplayMode: "minimal" }} />
          <Stack.Screen name="squad/chat/[id]" options={pushed(c, "Back")} />
          <Stack.Screen name="squad/group/[id]" options={pushed(c, "Back")} />
          <Stack.Screen name="squad/group/new" options={sheet(c, [1])} />
          <Stack.Screen name="squad/group/join" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="squad/group/invite" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="squad/challenge/new" options={sheet(c, [1])} />
          {/* Training together: start or the open session, join, invite, the indoor timer and the summary. */}
          <Stack.Screen name="together/index" options={sheet(c, [1])} />
          <Stack.Screen name="together/join" options={sheet(c, [1])} />
          <Stack.Screen name="together/invite" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="together/import" options={sheet(c, [0.75, 1])} />
          <Stack.Screen name="together/indoor" options={{ ...sheet(c, [1]), gestureEnabled: false }} />
          <Stack.Screen name="together/summary" options={sheet(c, [1])} />
          <Stack.Screen name="settings/moderation" />
          <Stack.Screen name="recap/index" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="wrapped/index" options={{ presentation: "fullScreenModal" }} />
          {__DEV__ && <Stack.Screen name="dev/icons" />}
          {FEATURES.notificationsInbox && <Stack.Screen name="inbox/index" options={pushed(c, "Back")} />}
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        {__DEV__ && <Stack.Screen name="dev/greeting" />}
        {__DEV__ && <Stack.Screen name="dev/inbox" />}
        {__DEV__ && <Stack.Screen name="dev/one-on-one" />}
        {__DEV__ && <Stack.Screen name="dev/play-fair" />}
        {__DEV__ && <Stack.Screen name="dev/together" />}
        {__DEV__ && <Stack.Screen name="dev/body" />}
        {__DEV__ && <Stack.Screen name="dev/plus" />}
        {__DEV__ && <Stack.Screen name="dev/shared-links" />}
        {__DEV__ && <Stack.Screen name="dev/history" />}
        {__DEV__ && <Stack.Screen name="dev/collections" />}
        {__DEV__ && <Stack.Screen name="dev/metrics" />}
        {__DEV__ && <Stack.Screen name="dev/intervals" />}
        {__DEV__ && <Stack.Screen name="dev/recap" />}
        {__DEV__ && <Stack.Screen name="dev/wrapped" />}
        {__DEV__ && <Stack.Screen name="dev/language" />}
        {__DEV__ && <Stack.Screen name="dev/onboarding" />}
        {__DEV__ && <Stack.Screen name="dev/fuel-past-day" />}
        {__DEV__ && <Stack.Screen name="dev/fuel-past-day-sheet" options={sheet(c, [0.75, 1])} />}
        {__DEV__ && <Stack.Screen name="dev/diet" />}
        <Stack.Screen name="invite/[code]" />
        <Stack.Screen name="group/[code]" />
        <Stack.Screen name="post/[id]" />
      </Stack>
      {step === "home" && uid ? <LiveWorkoutSync uid={uid} /> : null}
      {step === "home" && uid ? <HomeWidgetSync /> : null}
      {step === "home" && uid ? <GoalPlanSync /> : null}
      {step === "home" && uid ? <GpsSessionSync uid={uid} /> : null}
      {step === "home" && uid ? <TimeZoneSync uid={uid} /> : null}
      {step === "home" && uid ? <PhotoReminderSync /> : null}
      {step === "home" && uid && !cover ? <Celebrations uid={uid} /> : null}
      {step === "home" && uid && !cover ? <PlayFair /> : null}
      <PrefsSync />
      {/* Android's action sheets and text prompts (ui/OptionSheet.tsx). iOS uses its own. */}
      <OptionSheetHost />
      <LanguageSync chosen={language} />
      <ScreenTracker />
      <ShakeToReport enabled={step === "home" && !!uid} />
      {reduceAnimations ? <ReducedMotionConfig mode={ReduceMotion.Always} /> : null}
      {cover ? <View style={StyleSheet.absoluteFill}>{cover}</View> : null}
      <LaunchCover ready={!booting} />
    </>
  );
}

export { RouteErrorBoundary as ErrorBoundary } from "@/components/ErrorScreen";

/** Toasts sit clear of the + Log button, on whichever side it is, and go when the member signs out. */
function SideAwareToasts({ children }: { children: ReactNode }) {
  const { logButtonSide } = useDisplay();
  const route = usePathname();
  const member = useAuth().session?.user.id ?? null;
  return <ToastProvider member={member} logButtonSide={logButtonSide} route={route}>{children}</ToastProvider>;
}

/** Native headers take their light or dark glass from this theme, not from the phone, so it follows the phone here. */
function NavigationTheme({ children }: { children: ReactNode }) {
  const c = useColours();
  const base = useScheme() === "dark" ? DarkTheme : DefaultTheme;
  return <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: c.accentText, background: c.bg, card: c.bg, text: c.text, border: c.border } }}>{children}</ThemeProvider>;
}

export default withMonitoring(RootLayout);

function RootLayout() {
  const fontsReady = useAppFonts();
  const c = useColours();
  // Follows the app's theme (Settings > Appearance), not only the phone's: light text on dark, dark on light.
  const scheme = useScheme();
  // A new language redraws every screen in it.
  const language = useLanguage();
  // Export files left from an earlier visit go at start, apart from one made in the last few minutes, which an app it
  // was shared to (Android) may still be reading.
  useEffect(() => {
    clearExportFiles(false);
  }, []);
  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardProvider>
      <QueryProvider>
        <AuthProvider>
          <OnboardingProvider>
            <DisplayProvider>
              <AdvancedModeSync />
              <SideAwareToasts>
                <StatusBar style={scheme === "dark" ? "light" : "dark"} />
                <NavigationTheme key={language}>
                  <RootStack />
                </NavigationTheme>
              </SideAwareToasts>
            </DisplayProvider>
          </OnboardingProvider>
        </AuthProvider>
      </QueryProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
