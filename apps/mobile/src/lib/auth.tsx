import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearQueryCache } from "./query-client";
import { db } from "./supabase";
import { crumb } from "@/lib/breadcrumbs";

type AuthState = {
  session: Session | null;
  loading: boolean;
  /** Signed in with a password reset code: only the new password screen is open until it is saved. */
  recovering: boolean;
  endRecovery: () => void;
};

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
          await db.auth.signOut({ scope: "local" });
          setState((s) => ({ ...s, session: null, loading: false }));
          return;
        }
      }
      setState((s) => ({ ...s, session: data.session, loading: false }));
    });
    const { data } = db.auth.onAuthStateChange((event, session) => {
      crumb("auth", { event, signedIn: session !== null });
      if (event === "SIGNED_OUT") void clearQueryCache();
      setState((s) => ({
        session,
        loading: false,
        recovering: event === "PASSWORD_RECOVERY" ? true : event === "SIGNED_OUT" ? false : s.recovering,
      }));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo(() => ({ ...state, endRecovery }), [state, endRecovery]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
