// The AI coach and AI logging: consent, uses left, the chat and the describe and photo steps. The coach edge function
// holds the OpenAI key and enforces the cap, consent and safety rules; this only shows what it says.
import { askCoach, clearCoachMessages, coachStatus, CoachRefused, describeLog, type DescribedMeal, type DescribedWorkout, getAiConsent, listCoachMessages, markPlanChangesApplied, memberMessage, photoLog, setConsent, type CoachMessage } from "@4core/api";
import { AI_CONSENT_KIND, type CoachEvent, type PlanChange, type SupportKind } from "@4core/core/coach";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetch as streamingFetch } from "expo/fetch";
import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { consentsKey } from "@/data/consents";
import { track } from "@/lib/analytics";
import { useAuth } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { coachStatusKey } from "@/lib/plus-change";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
const K = {
  consent: (uid: string) => ["ai-consent", uid] as const,
  status: coachStatusKey,
  messages: (uid: string) => ["coach-messages", uid] as const,
};

/** Whether the member agreed to the AI features, and when. */
export function useAiConsent() {
  const uid = useUid();
  return useQuery({ queryKey: K.consent(uid ?? "-"), queryFn: () => getAiConsent(db), enabled: uid !== null });
}

export function useSetAiConsent() {
  const uid = useUid() ?? "-";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (granted: boolean) => setConsent(db, AI_CONSENT_KIND, granted),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: K.consent(uid) });
      void qc.invalidateQueries({ queryKey: consentsKey(uid) });
      void qc.invalidateQueries({ queryKey: K.status(uid) });
    },
  });
}

/** Where an AI feature goes: straight there with consent, or to the consent screen first, which then carries on. */
export function useAiGate() {
  const consent = useAiConsent();
  return useCallback((next: string) => {
    if (consent.data?.granted) router.push(next as never);
    else router.push({ pathname: "/coach/consent", params: { next } });
  }, [consent.data?.granted]);
}

/** Uses left today and when they come back. */
export function useCoachStatus() {
  const uid = useUid();
  return useQuery({ queryKey: K.status(uid ?? "-"), queryFn: () => coachStatus(db), enabled: uid !== null, staleTime: 30_000 });
}

export function useCoachMessages() {
  const uid = useUid();
  return useQuery({ queryKey: K.messages(uid ?? "-"), queryFn: () => listCoachMessages(db), enabled: uid !== null });
}

export function useClearCoach() {
  const uid = useUid() ?? "-";
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => clearCoachMessages(db), onSuccess: () => qc.setQueryData(K.messages(uid), []) });
}

export function useMarkApplied() {
  const uid = useUid() ?? "-";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, applied }: { id: string; applied: number[] }) => markPlanChangesApplied(db, id, applied),
    onSuccess: (_r, v) => qc.setQueryData<CoachMessage[]>(K.messages(uid), (all) => all?.map((m) => (m.id === v.id ? { ...m, applied: v.applied } : m))),
  });
}

/** The reply being written: what has arrived so far, any plan changes, and a help card. */
export type LiveReply = { question: string; text: string; changes: PlanChange[]; support: SupportKind | null; done: boolean };
export type AskProblem = { code: string; message: string; resetsAt?: number };

/** Sends a question and streams the reply in. When it is done the saved chat is read again and the reply leaves. */
export function useAskCoach() {
  const uid = useUid() ?? "-";
  const qc = useQueryClient();
  const [live, setLive] = useState<LiveReply | null>(null);
  const [problem, setProblem] = useState<AskProblem | null>(null);
  const abort = useRef<AbortController | null>(null);

  const ask = useCallback(async (question: string) => {
    if (abort.current) return;
    const controller = new AbortController();
    abort.current = controller;
    setProblem(null);
    setLive({ question, text: "", changes: [], support: null, done: false });
    void track("coach_asked");
    const onEvent = (e: CoachEvent) => {
      if (e.type === "start") qc.setQueryData(K.status(uid), (s: { left: number } | undefined) => (s ? { ...s, left: e.left } : s));
      else if (e.type === "delta") setLive((r) => (r ? { ...r, text: r.text + e.text } : r));
      else if (e.type === "replace") setLive((r) => (r ? { ...r, text: e.text, support: e.support ?? null } : r));
      else if (e.type === "plan") setLive((r) => (r ? { ...r, changes: e.changes } : r));
      else if (e.type === "error") setProblem({ code: e.code, message: e.message, ...(e.resetsAt ? { resetsAt: e.resetsAt } : {}) });
      else if (e.type === "done") setLive((r) => (r ? { ...r, done: true } : r));
    };
    try {
      await askCoach(db, question, { fetch: (url, init) => streamingFetch(url, init as never) as unknown as Promise<Response>, onEvent, signal: controller.signal });
    } catch (error) {
      if (!controller.signal.aborted) {
        const e = error instanceof CoachRefused ? error : null;
        setProblem({ code: e?.code ?? "unavailable", message: memberMessage(error, t("errors:coach.unavailable")), ...(e?.resetsAt ? { resetsAt: e.resetsAt } : {}) });
      }
    } finally {
      abort.current = null;
      await Promise.all([qc.invalidateQueries({ queryKey: K.messages(uid) }), qc.invalidateQueries({ queryKey: K.status(uid) })]);
      setLive(null);
    }
  }, [qc, uid]);

  const stop = useCallback(() => abort.current?.abort(), []);
  return { ask, stop, live, problem, clearProblem: () => setProblem(null), busy: live !== null };
}

/** Describe a meal or a workout, typed or said. */
export function useDescribe() {
  const uid = useUid() ?? "-";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, text }: { kind: "meal" | "workout"; text: string }): Promise<DescribedMeal | DescribedWorkout> => (kind === "meal" ? describeLog(db, "meal", text) : describeLog(db, "workout", text)),
    onSettled: () => qc.invalidateQueries({ queryKey: K.status(uid) }),
  });
}

/** A photo of a meal, as a small JPEG in base64. It is not stored anywhere. */
export function usePhotoLog() {
  const uid = useUid() ?? "-";
  const qc = useQueryClient();
  return useMutation({ mutationFn: (jpegBase64: string) => photoLog(db, jpegBase64), onSettled: () => qc.invalidateQueries({ queryKey: K.status(uid) }) });
}
