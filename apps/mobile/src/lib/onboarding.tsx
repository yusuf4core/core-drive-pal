import { defaultOnboardingAnswers, restoreOnboardingAnswers, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

// A new member's answers live on the device until their account exists, so closing the app mid-way
// loses nothing. accountEmail is set once they create an account here: only that account gets the
// answers saved to it, never someone who signs in to an existing account.
const KEY = "fourcore-onboarding";

type Saved = { answers: OnboardingAnswers; accountEmail: string | null; pendingInvite: string | null };

type Store = Saved & {
  ready: boolean;
  /** Pass a function to build the change from the latest answers, as text fields can fire with stale values. */
  update: (changes: Partial<OnboardingAnswers> | ((a: OnboardingAnswers) => Partial<OnboardingAnswers>)) => void;
  setAccountEmail: (email: string | null) => void;
  /** After the answers are saved to the account: clears them, keeping an invite to offer after the username step. */
  finish: () => void;
  clearInvite: () => void;
};

const empty = (): Saved => ({ answers: defaultOnboardingAnswers(), accountEmail: null, pendingInvite: null });
const OnboardingContext = createContext<Store | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(empty);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<Record<keyof Saved, unknown>>;
        setSaved({
          answers: restoreOnboardingAnswers(parsed.answers),
          accountEmail: typeof parsed.accountEmail === "string" ? parsed.accountEmail : null,
          pendingInvite: typeof parsed.pendingInvite === "string" ? parsed.pendingInvite : null,
        });
      })
      .catch(() => undefined)
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    void AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => undefined);
  }, [saved]);

  const update = useCallback(
    (changes: Partial<OnboardingAnswers> | ((a: OnboardingAnswers) => Partial<OnboardingAnswers>)) =>
      setSaved((s) => ({ ...s, answers: { ...s.answers, ...(typeof changes === "function" ? changes(s.answers) : changes) } })),
    [],
  );
  const setAccountEmail = useCallback((accountEmail: string | null) => setSaved((s) => ({ ...s, accountEmail })), []);
  const finish = useCallback(() => setSaved((s) => ({ ...empty(), pendingInvite: s.answers.inviteCode })), []);
  const clearInvite = useCallback(() => setSaved((s) => ({ ...s, pendingInvite: null })), []);

  const value = useMemo(() => ({ ...saved, ready, update, setAccountEmail, finish, clearInvite }), [saved, ready, update, setAccountEmail, finish, clearInvite]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): Store {
  const store = useContext(OnboardingContext);
  if (!store) throw new Error("useOnboarding needs OnboardingProvider");
  return store;
}
