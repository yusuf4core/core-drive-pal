import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CoachAvatar } from "@/components/fc/Brand";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { F, PageHeader, body, card } from "@/components/fc/ui";
import { buildCoachContext, parseMealSuggestion, type MealSuggestion } from "@/lib/fc/coach-context";
import { emptyNutrients } from "@/lib/fc/foods";
import { pageHead } from "@/lib/fc/head";
import { isUnder16, useDemo, useTodayTotals, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/coach")({
  head: pageHead("Coach", "Chat with your AI performance coach about food, training and recovery."),
  component: CoachPage,
});

const SUGGESTED_PROMPTS = ["What should I eat before tonight's session?", "Am I hitting protein this week?", "Why did my squat stall?", "Build me a high-protein dinner from what's left"];

function CoachPage() {
  const s = useDemo();
  const { total, from4Core, waterMl, targets } = useTodayTotals();
  const [input, setInput] = useState("");
  const [loggedIds, setLoggedIds] = useState<Record<string, boolean>>({});
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const ctx = buildCoachContext({ name: s.name, age: userAge(s.dob), under16: isUnder16(s.dob), profile: s.profile, isTrainingDay: s.isTrainingDay, targets, today: total, from4Core, waterMl, weekHistory: s.weekHistory, programmeId: s.programmeId, programmeWeek: s.programmeWeek, readiness: s.readiness, workoutLog: s.workoutLog });
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/coach", body: () => ({ context: ctxRef.current }) }), []);
  const { messages, setMessages, sendMessage, status, stop } = useChat({
    id: "4core-coach-demo",
    messages: s.coachMessages,
    transport,
    onError: (error) => setErrMsg(error.message || "Coach could not reply right now. Try again in a moment."),
  });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (messages.length > 0 && status === "ready") s.setCoachMessages(messages);
  }, [messages, status]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages.length, status]);
  useEffect(() => { if (!busy) inputRef.current?.focus(); }, [busy]);

  const submitText = (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setErrMsg(null);
    if (s.offline) {
      setErrMsg("You're offline. Turn off Demo: offline in Profile to chat with AI Coach.");
      return;
    }
    setInput("");
    void sendMessage({ text: clean });
  };

  const logSuggestedMeal = (messageId: string, meal: MealSuggestion) => {
    s.logFood({
      meal: meal.meal,
      kind: "food",
      name: meal.name,
      servingLabel: meal.servingLabel,
      qty: 1,
      nutrients: { ...emptyNutrients(), kcal: meal.kcal, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, caffeine: isUnder16(s.dob) ? 0 : meal.caffeine },
      source: "quick-add",
    });
    setLoggedIds((prev) => ({ ...prev, [messageId]: true }));
    toast.success("Logged to Fuel");
  };

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader title="4Core Coach" />
      <div style={body}>
        <div style={{ maxWidth: 820, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <details style={{ ...card, padding: 0, gap: 0, overflow: "hidden" }}>
            <summary style={{ minHeight: 56, padding: 16, cursor: "pointer", fontWeight: 700, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>Today's briefing <span style={{ ...F.sub }}>3 focus points</span></summary>
            <div style={{ padding: "0 16px 16px" }}><DailyBriefingCard /></div>
          </details>

          <section style={{ ...card, gap: 16, padding: 16 }} aria-label="4Core Coach chat">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CoachAvatar size={36} />
                <div>
                  <h2 style={{ ...F.bebas, margin: 0 }}>4Core Coach</h2>
                  <div style={{ ...F.sub, marginTop: 2 }}>Your fuel, lifts and readiness are in context.</div>
                </div>
              </div>
              {messages.length > 0 && <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 14px", fontSize: 14 }} onClick={() => { setMessages([]); s.clearCoachMessages(); setErrMsg(null); }}>New chat</button>}
            </div>

            <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }} aria-label="Suggested questions">
              {SUGGESTED_PROMPTS.map((prompt) => <button key={prompt} onClick={() => submitText(prompt)} disabled={busy} style={{ minHeight: 44, padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,0.18)", background: "#ffffff", color: "#000000", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0 }}>{prompt}</button>)}
            </div>

            {messages.length === 0 && <div style={{ padding: "8px 0" }}><div style={{ fontWeight: 700, fontSize: 18 }}>What do you want to work on?</div><p style={{ ...F.body, color: "#4a4a4a", margin: "6px 0 0" }}>Pick a prompt above or write your own question.</p></div>}

            {messages.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {messages.map((message) => {
                  const isUser = message.role === "user";
                  const rawText = message.parts.filter((part): part is { type: "text"; text: string } => part.type === "text").map((part) => part.text).join("");
                  const { cleanText, meal } = isUser ? { cleanText: rawText, meal: null } : parseMealSuggestion(rawText);
                  return (
                    <div key={message.id} style={{ alignSelf: isUser ? "flex-end" : "stretch", maxWidth: isUser ? "86%" : "100%", display: "flex", flexDirection: "column", gap: 8 }}>
                      {isUser ? (
                        <div style={{ background: "#000000", color: "#ffffff", borderRadius: "14px 14px 4px 14px", padding: "12px 16px", ...F.body, whiteSpace: "pre-wrap" }}>{cleanText}</div>
                      ) : (
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                          <CoachAvatar size={30} />
                          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                            <span style={{ ...F.bebas, color: "#5802ae" }}>4Core Coach</span>
                            <div style={{ color: "#000000", ...F.body, whiteSpace: "pre-wrap" }}>{cleanText}</div>
                          </div>
                        </div>
                      )}
                      {meal && (
                        <div style={{ border: "1px solid #5802ae", borderRadius: 12, padding: 16, background: "#faf6ff", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 16 }}>{meal.name}</div><div style={{ ...F.sub, marginTop: 4 }}>{meal.servingLabel} · {meal.kcal} kcal · {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F</div></div>
                          <button className="fc-btn" disabled={Boolean(loggedIds[message.id])} onClick={() => logSuggestedMeal(message.id, meal)} style={{ minHeight: 44, height: 44, fontSize: 14 }}>{loggedIds[message.id] ? "Logged" : "Log this"}</button>
                        </div>
                      )}
                      {!isUser && cleanText && <div style={{ ...F.sub, borderBottom: "1px solid rgba(0,0,0,0.08)", paddingBottom: 12 }}>Guidance, not medical advice.</div>}
                    </div>
                  );
                })}
                {status === "submitted" && (
                  <div style={{ display: "flex", alignItems: "center", gap: 10, ...F.body, color: "#5802ae" }}>
                    <CoachAvatar size={28} />
                    <span>4Core Coach is thinking...</span>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            )}

            {errMsg && <div role="alert" style={{ background: "#fff0f4", border: "1px solid #eb0448", color: "#a40032", borderRadius: 10, padding: 12, ...F.body, fontSize: 16 }}>{errMsg}</div>}

            <form onSubmit={(event) => { event.preventDefault(); submitText(input); }} style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
              <textarea ref={inputRef} aria-label="Message your coach" rows={2} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submitText(input); } }} placeholder="Ask about food, training or recovery..." style={{ flex: 1, minWidth: 0, borderRadius: 12, border: "1px solid rgba(0,0,0,0.24)", padding: 12, fontSize: 16, lineHeight: 1.5, fontFamily: "inherit", resize: "none" }} />
              {busy ? <button type="button" className="fc-btn-secondary" onClick={() => stop()}>Stop</button> : <button type="submit" className="fc-btn" disabled={!input.trim()}>Send</button>}
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
