import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { F, PageHeader, body, card } from "@/components/fc/ui";
import { buildCoachContext, parseMealSuggestion, type MealSuggestion } from "@/lib/fc/coach-context";
import { emptyNutrients } from "@/lib/fc/foods";
import { pageHead } from "@/lib/fc/head";
import { isUnder16, useDemo, useTodayTotals, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/coach")({
  head: pageHead("Coach", "AI performance coach with daily briefing, meal suggestions and training advice."),
  component: CoachPage,
});

const SUGGESTED_PROMPTS = [
  "What should I eat before tonight's session?",
  "Am I hitting protein this week?",
  "Why did my squat stall?",
  "Build me a high-protein dinner from what's left",
];

function CoachPage() {
  const s = useDemo();
  const { total, from4Core, waterMl, targets } = useTodayTotals();
  const [input, setInput] = useState("");
  const [loggedIds, setLoggedIds] = useState<Record<string, boolean>>({});
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const ctx = buildCoachContext({
    name: s.name,
    age: userAge(s.dob),
    under16: isUnder16(s.dob),
    profile: s.profile,
    isTrainingDay: s.isTrainingDay,
    targets,
    today: total,
    from4Core,
    waterMl,
    weekHistory: s.weekHistory,
    programmeId: s.programmeId,
    programmeWeek: s.programmeWeek,
    readiness: s.readiness,
    workoutLog: s.workoutLog,
  });
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/coach",
        body: () => ({ context: ctxRef.current }),
      }),
    [],
  );

  const { messages, setMessages, sendMessage, status, stop } = useChat({
    id: "4core-coach-demo",
    messages: s.coachMessages,
    transport,
    onError: (e) => {
      setErrMsg(e.message || "Coach could not reply right now. Try again in a moment.");
    },
  });

  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (messages.length > 0 && status === "ready") {
      s.setCoachMessages(messages);
    }
  }, [messages, status]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, status]);

  useEffect(() => {
    if (!busy) inputRef.current?.focus();
  }, [busy]);

  const submitText = (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setErrMsg(null);
    if (s.offline) {
      setErrMsg("You're in offline demo mode. Turn off Demo: offline in Profile to chat with AI Coach.");
      return;
    }
    setInput("");
    void sendMessage({ text: clean });
  };

  const logSuggestedMeal = (msgId: string, m: MealSuggestion) => {
    const safeCaffeine = isUnder16(s.dob) ? 0 : m.caffeine;
    s.logFood({
      meal: m.meal,
      kind: "food",
      name: m.name,
      servingLabel: m.servingLabel,
      qty: 1,
      nutrients: {
        ...emptyNutrients(),
        kcal: m.kcal,
        protein: m.protein,
        carbs: m.carbs,
        fat: m.fat,
        caffeine: safeCaffeine,
      },
      source: "quick-add",
    });
    setLoggedIds((prev) => ({ ...prev, [msgId]: true }));
  };

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader
        eyebrow="AI Performance Coach"
        title="Coach"
        right={
          messages.length > 0 ? (
            <button
              onClick={() => { setMessages([]); s.clearCoachMessages(); setErrMsg(null); }}
              style={{ height: 44, padding: "0 16px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.28)", background: "transparent", color: "#ffffff", fontWeight: 600, fontSize: 14 }}
            >
              New chat
            </button>
          ) : null
        }
      />

      <div style={body}>
        <div style={{ maxWidth: 820, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <DailyBriefingCard />

          <div style={{ ...card, gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Ask your coach</span>
              <span style={{ ...F.ocr, color: "#4a4a4a" }}>knows your fuel, lifts & readiness</span>
            </div>

            {messages.length === 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {SUGGESTED_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => submitText(q)}
                    disabled={busy}
                    style={{
                      textAlign: "left",
                      padding: "10px 14px",
                      borderRadius: 10,
                      border: "1px solid rgba(0,0,0,0.16)",
                      background: "#f9f9f9",
                      color: "#000000",
                      fontSize: 14,
                      fontWeight: 500,
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {messages.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {messages.map((m) => {
                  const isUser = m.role === "user";
                  const rawText = m.parts
                    .filter((p): p is { type: "text"; text: string } => p.type === "text")
                    .map((p) => p.text)
                    .join("");
                  const { cleanText, meal } = isUser ? { cleanText: rawText, meal: null } : parseMealSuggestion(rawText);

                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: isUser ? "flex-end" : "stretch",
                        maxWidth: isUser ? "86%" : "100%",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          background: isUser ? "#000000" : "transparent",
                          color: isUser ? "#ffffff" : "#000000",
                          borderRadius: isUser ? "14px 14px 4px 14px" : 0,
                          padding: isUser ? "12px 16px" : "4px 0",
                          fontSize: 15,
                          lineHeight: 1.55,
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {cleanText}
                      </div>

                      {meal && (
                        <div style={{ border: "1px solid #5802ae", borderRadius: 12, padding: 14, background: "#faf6ff", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 15 }}>{meal.name}</div>
                            <div style={{ ...F.ocr, color: "#4a4a4a", marginTop: 2 }}>
                              {meal.servingLabel} · {meal.kcal} kcal · {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F
                            </div>
                          </div>
                          <button
                            disabled={Boolean(loggedIds[m.id])}
                            onClick={() => logSuggestedMeal(m.id, meal)}
                            style={{
                              height: 40,
                              padding: "0 16px",
                              borderRadius: 8,
                              border: 0,
                              background: loggedIds[m.id] ? "#56d402" : "#5802ae",
                              color: loggedIds[m.id] ? "#000000" : "#ffffff",
                              fontWeight: 700,
                              fontSize: 13,
                            }}
                          >
                            {loggedIds[m.id] ? "Logged ✓" : "Log this"}
                          </button>
                        </div>
                      )}

                      {!isUser && cleanText && (
                        <div style={{ ...F.ocr, fontSize: 10, color: "#4a4a4a", borderBottom: "1px solid rgba(0,0,0,0.08)", paddingBottom: 10 }}>
                          Guidance, not medical advice.
                        </div>
                      )}
                    </div>
                  );
                })}

                {status === "submitted" && (
                  <div style={{ ...F.ocr, color: "#5802ae" }}>Coach is thinking...</div>
                )}
                <div ref={bottomRef} />
              </div>
            )}

            {errMsg && (
              <div role="alert" style={{ background: "#fff0f4", border: "1px solid #eb0448", color: "#eb0448", borderRadius: 8, padding: "10px 12px", fontSize: 13 }}>
                {errMsg}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitText(input);
              }}
              style={{ display: "flex", gap: 10, alignItems: "flex-end" }}
            >
              <textarea
                ref={inputRef}
                aria-label="Message your coach"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submitText(input);
                  }
                }}
                placeholder="Ask about your macros, pre-workout timing, or lifts..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  borderRadius: 10,
                  border: "1px solid rgba(0,0,0,0.2)",
                  padding: "10px 12px",
                  fontSize: 15,
                  fontFamily: "inherit",
                  resize: "none",
                }}
              />
              {busy ? (
                <button
                  type="button"
                  onClick={() => stop()}
                  style={{ height: 48, padding: "0 18px", borderRadius: 8, border: "1px solid #000000", background: "#ffffff", color: "#000000", fontWeight: 700, fontSize: 14 }}
                >
                  Stop
                </button>
              ) : (
                <button type="submit" className="fc-btn" disabled={!input.trim()} style={{ height: 48, padding: "0 20px", fontSize: 15 }}>
                  Send
                </button>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}