import type { Session } from "@supabase/supabase-js";
import { discardSessionsOnSignOut, leaveSessionsOnSignOut, showSessionsOnSignIn } from "@/lib/session-sign-out";
import * as Notifications from "expo-notifications";
import { MediaControls } from "../../modules/media-controls";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearQueryCache } from "./query-client";
import { db } from "./supabase";
import { crumb } from "@/lib/breadcrumbs";
import { clearExportFiles } from "@/lib/export-files";
import { secureStorage } from "@/lib/secure-storage";
import { clearOnSignOut, forgetOldSpotify } from "@/lib/signed-out-steps";
import { resetSquadSections } from "@/lib/squad-section";

type AuthState = {
  session: Session | null;
  loading: boolean;
  /** Signed in with a password reset code: only the new password screen is open until it is saved. */
  recovering: boolean;
  endRecovery: () => void;
};

// While a Google or Apple sign-in finishes (the profile is checked or made, or an empty new account removed), the
// session it makes is kept from the app, so no screen acts on an account that is not ready. See lib/social-sign-in.
let holds = 0;
const released = new Set<() => void>();
/** Keeps session changes from the app until the returned function is called. */
export function holdAuth(): () => void {
  holds += 1;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds -= 1;
    if (holds === 0) for (const fn of released) fn();
  };
}

const AuthContext = createContext<AuthState>({ session: null, loading: true, recovering: false, endRecovery: () => undefined });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState({ session: null as Session | null, loading: true, recovering: false });
  const endRecovery = useCallback(() => setState((s) => ({ ...s, recovering: false })), []);

  useEffect(() => {
    db.auth.getSession().then(async ({ data }) => {
      // A saved session can outlive its account (deleted elsewhere). The server then refuses the
      // user, and the member is signed out instead of being stuck. Network errors keep the session.
      if (data.session) {
        const { error } = await db.auth.getUser();
        if (error && (error.status === 401 || error.status === 403 || /does not exist|not found/i.test(error.message))) {
          // The account was deleted elsewhere: its run goes too, before the sign-out would keep it.
          await discardSessionsOnSignOut();
          await db.auth.signOut({ scope: "local" });
          setState((s) => ({ ...s, session: null, loading: false }));
          return;
        }
      }
      setState((s) => ({ ...s, session: data.session, loading: false }));
    });
    const publish = () => void db.auth.getSession().then(({ data: now }) => setState((s) => ({ ...s, session: now.session, loading: false })));
    released.add(publish);
    const { data } = db.auth.onAuthStateChange((event, session) => {
      crumb("auth", { event, signedIn: session !== null, held: holds > 0 });
      // Every sign-out, account deletion's included: no export file (health data) stays on the phone after it.
      // Nor the cover picture of what was playing (music controls on Android), nor a Spotify sign-in an older build kept.
      // Before the hold: a Google or Apple sign-in in progress holds the event, and must still show its own sessions.
      // clearOnSignOut runs every step even when one throws, so the cache and the session below are always cleared.
      if (event === "SIGNED_OUT") {
        clearOnSignOut({
          clearExportFiles: () => clearExportFiles(true),
          clearArtwork: () => MediaControls?.clearArtwork(),
          leaveSessions: leaveSessionsOnSignOut,
          forgetOldSpotify: () => forgetOldSpotify((key) => secureStorage.removeItem(key)),
          // A “Rest over” alert (which names the exercise) or a push already delivered goes from Notification Centre too.
          clearDelivered: () => Notifications.dismissAllNotificationsAsync(),
        });
      } else if (session) showSessionsOnSignIn();
      // And no Squad section asked for by the last member (lib/squad-section.ts).
      if (event === "SIGNED_OUT") resetSquadSections();
      if (holds > 0) return;
      if (event === "SIGNED_OUT") void clearQueryCache();
      setState((s) => ({
        session,
        loading: false,
        recovering: event === "PASSWORD_RECOVERY" ? true : event === "SIGNED_OUT" ? false : s.recovering,
      }));
    });
    return () => {
      released.delete(publish);
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(() => ({ ...state, endRecovery }), [state, endRecovery]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
