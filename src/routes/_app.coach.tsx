import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { CoachAvatar, FourMark } from "@/components/fc/Brand";
import {
  CanActionCard,
  CoachMarkdown,
  MealActionCard,
  ReminderActionCard,
  WaterActionCard,
  WorkoutTweakActionCard,
} from "@/components/fc/CoachCards";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { ThumbDownIcon, ThumbUpIcon } from "@/components/fc/icons";
import { F, PageHeader } from "@/components/fc/ui";
import {
  buildRulesFallbackReply,
  buildStarterPrompts,
  defaultMealSlotForTime,
  detectContradiction,
  extractSessionPreferences,
  parseCoachReply,
  useCoachContext,
} from "@/lib/fc/coach-context";
import { todayKey } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { useDemo } from "@/lib/fc/store";
import type { MealPhotoEstimate } from "@/lib/ai/coach.server";

export const Route = createFileRoute("/_app/coach")({
  validateSearch: (search): { q?: string; snap?: string } => {
    const q = typeof search["q"] === "string" ? search["q"].trim() : "";
    const snap = search["snap"] === "1" ? "1" : "";
    const out: { q?: string; snap?: string } = {};
    if (q) out.q = q;
    if (snap) out.snap = snap;
    return out;
  },
  head: pageHead("Coach", "Chat with your AI performance coach about food, training and recovery."),
  component: CoachPage,
});

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      const raw = String(reader.result || "");
      const img = new Image();
      img.onerror = () => resolve(raw);
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx2d = canvas.getContext("2d");
        if (!ctx2d) {
          resolve(raw);
          return;
        }
        ctx2d.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

function CoachPage() {
  const s = useDemo();
  const search = Route.useSearch();
  const ctx = useCoachContext();
  const [input, setInput] = useState(search.q ?? "");
  const [menuOpen, setMenuOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoThumbs, setPhotoThumbs] = useState<Record<string, string>>({});
  const [doneActions, setDoneActions] = useState<Record<string, boolean>>({});
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const retriedIdsRef = useRef<Set<string>>(new Set());
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/coach", body: () => ({ context: ctxRef.current }) }), []);
  const { messages, setMessages, sendMessage, status, stop } = useChat({
    id: "4core-coach-demo",
    messages: s.coachMessages,
    transport,
    onError: (error) => setErrMsg(error.message || "Coach could not reply right now. Try again in a moment."),
  });
  const busy = status === "submitted" || status === "streaming" || photoBusy;
  const starterPrompts = useMemo(() => buildStarterPrompts(ctx), [ctx.localHour, ctx.sessions.loggedToday, ctx.sessions.nextSessionTime, ctx.remaining.protein, ctx.readiness.score, ctx.nextReward.title]);
  const activePrefs = s.coachSessionPrefs.date === todayKey() ? s.coachSessionPrefs.items : [];

  useEffect(() => {
    if (search.q) {
      setInput(search.q);
      inputRef.current?.focus();
    }
  }, [search.q]);

  useEffect(() => {
    if (search.snap === "1") {
      toast("Tap Photo below to snap a meal for a macro estimate.");
      photoInputRef.current?.click();
    }
  }, [search.snap]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(132, Math.max(44, el.scrollHeight))}px`;
  }, [input]);

  useEffect(() => {
    if (messages.length > 0 && status === "ready") s.setCoachMessages(messages);
  }, [messages, status]);

  // Contradiction check: verify latest assistant message matches shared computed context
  useEffect(() => {
    if (status !== "ready" || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (!last || last.role !== "assistant") return;
    const rawText = last.parts.filter((p): p is { type: "text"; text: string } => p.type === "text").map((p) => p.text).join("");
    const contradiction = detectContradiction(rawText, ctxRef.current);
    if (!contradiction) return;

    if (!retriedIdsRef.current.has(last.id)) {
      retriedIdsRef.current.add(last.id);
      const prevMessages = messages.slice(0, -1);
      setMessages(prevMessages);
      void sendMessage({
        text: `Correction needed: check USER CONTEXT again (${contradiction}). Answer my previous question accurately using only the remaining numbers in context.`,
      });
    } else {
      const fallback = buildRulesFallbackReply(ctxRef.current);
      const replaced: UIMessage = {
        ...last,
        parts: [{ type: "text", text: fallback }],
      };
      const next = [...messages.slice(0, -1), replaced];
      setMessages(next);
      s.setCoachMessages(next);
    }
  }, [status, messages]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages.length, status]);

  const submitText = (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setErrMsg(null);
    if (s.offline) {
      setErrMsg("You're offline. Turn off Demo: offline in Profile to chat with AI Coach.");
      return;
    }
    for (const pref of extractSessionPreferences(clean)) {
      s.addCoachSessionPref(pref);
    }
    setInput("");
    void sendMessage({ text: clean });
  };

  const handleMealPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setErrMsg(null);
    if (s.offline) {
      setErrMsg("You're offline. Turn off Demo: offline in Profile to snap a meal.");
      return;
    }
    setPhotoBusy(true);
    try {
      const dataUrl = await compressImageFile(file);
      const userMsgId = `photo-u-${Date.now()}`;
      setPhotoThumbs((prev) => ({ ...prev, [userMsgId]: dataUrl }));
      const userMsg: UIMessage = {
        id: userMsgId,
        role: "user",
        parts: [{ type: "text", text: "Estimate the macros in this meal photo." }],
      };
      const nextWithUser = [...messages, userMsg];
      setMessages(nextWithUser);

      const res = await fetch("/api/coach-meal-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: dataUrl, context: ctxRef.current }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Could not estimate that photo.");
      }
      const est = (await res.json()) as MealPhotoEstimate;
      const slot = defaultMealSlotForTime(ctxRef.current.localHour, ctxRef.current.sessions.nextSessionTime);
      const assistantText = [
        `**Estimated ${est.kcal} kcal and ${est.protein}g protein for ${est.name}.**`,
        "",
        `- ${est.note}`,
        `- Adjust the portion stepper below if your plate was bigger or smaller.`,
        "",
        "```meal-suggestion",
        JSON.stringify({
          name: est.name,
          meal: slot,
          servingLabel: est.servingLabel,
          kcal: est.kcal,
          protein: est.protein,
          carbs: est.carbs,
          fat: est.fat,
          caffeine: 0,
          estimate: true,
          items: est.items,
        }),
        "```",
        "```follow-ups",
        JSON.stringify(["How does this fit my day?", "Add a side for more protein", "What should I eat next?"]),
        "```",
      ].join("\n");
      const assistantMsg: UIMessage = {
        id: `photo-a-${Date.now()}`,
        role: "assistant",
        parts: [{ type: "text", text: assistantText }],
      };
      const finalMessages = [...nextWithUser, assistantMsg];
      setMessages(finalMessages);
      s.setCoachMessages(finalMessages);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not estimate meal photo.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const markDone = (key: string) => setDoneActions((prev) => ({ ...prev, [key]: true }));

  const overflowMenu = (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        aria-label="Coach options"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
        style={{
          width: 44,
          height: 44,
          borderRadius: 999,
          border: "1px solid rgba(255,255,255,0.32)",
          background: "rgba(255,255,255,0.06)",
          color: "#ffffff",
          fontSize: 20,
          fontWeight: 700,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        ⋯
      </button>
      {menuOpen && (
        <div
          role="menu"
          style={{
            position: "absolute",
            right: 0,
            top: 50,
            minWidth: 180,
            zIndex: 50,
            background: "var(--fc-surface)",
            color: "var(--fc-text)",
            border: "1px solid var(--fc-border-strong)",
            borderRadius: 12,
            padding: 6,
            boxShadow: "0 12px 32px rgba(0,0,0,0.28)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMessages([]);
              s.clearCoachMessages();
              setErrMsg(null);
              setMenuOpen(false);
              toast.success("Started a new chat");
            }}
            style={{ minHeight: 44, padding: "0 12px", border: 0, borderRadius: 8, background: "transparent", color: "var(--fc-text)", fontWeight: 600, fontSize: 14, textAlign: "left" }}
          >
            New chat
          </button>
        </div>
      )}
    </div>
  );

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;

  return (
    <div className="fc-coach-shell">
      <PageHeader title="Coach" />

      <div className="fc-coach-thread" aria-label="4Core Coach chat">
        <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "flex-end", minHeight: 44 }}>{overflowMenu}</div>
          <DailyBriefingCard onSelectBullet={(question) => submitText(question)} />

          {messages.length === 0 && (
            <section aria-label="Suggested questions" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ ...F.bebas, color: "var(--fc-text-muted)" }}>Quick starts for {ctx.currentTime}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={busy}
                    onClick={() => submitText(prompt)}
                    style={{
                      minHeight: 60,
                      padding: "12px 14px",
                      borderRadius: 12,
                      border: "1px solid var(--fc-border)",
                      background: "var(--fc-surface)",
                      color: "var(--fc-text)",
                      fontSize: 14,
                      fontWeight: 600,
                      lineHeight: 1.35,
                      textAlign: "left",
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </section>
          )}

          {messages.map((message) => {
            const isUser = message.role === "user";
            const rawText = message.parts
              .filter((part): part is { type: "text"; text: string } => part.type === "text")
              .map((part) => part.text)
              .join("");
            const parsed = isUser ? null : parseCoachReply(rawText, ctx);
            const isLatestAssistant = message.id === lastAssistantId && !busy;
            const followUps =
              parsed && parsed.followUps.length > 0
                ? parsed.followUps
                : isLatestAssistant && parsed && parsed.quickReplies.length === 0
                  ? ["Make it vegetarian", "Quicker option", "What about after?"]
                  : [];
            const fb = s.coachFeedback[message.id];
            const thumb = photoThumbs[message.id];

            return (
              <div
                key={message.id}
                style={{
                  alignSelf: isUser ? "flex-end" : "stretch",
                  maxWidth: isUser ? "86%" : "100%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                {isUser ? (
                  <div style={{ background: "#5802ae", color: "#ffffff", borderRadius: "14px 14px 4px 14px", padding: "12px 16px", ...F.body, display: "flex", flexDirection: "column", gap: 8 }}>
                    {thumb && <img alt="Meal photo" src={thumb} style={{ width: 180, maxHeight: 140, objectFit: "cover", borderRadius: 8 }} />}
                    <span style={{ whiteSpace: "pre-wrap" }}>{rawText}</span>
                  </div>
                ) : (
                  <div style={{ background: "var(--fc-surface)", border: "1px solid var(--fc-border)", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                      <CoachAvatar size={30} />
                      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                        <span style={{ ...F.bebas, color: "var(--fc-accent-text)" }}>4Core Coach</span>
                        {parsed?.cleanText && <CoachMarkdown text={parsed.cleanText} />}
                      </div>
                    </div>

                    {parsed?.quickReplies && parsed.quickReplies.length > 0 && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="group" aria-label="Quick replies">
                        {parsed.quickReplies.map((reply) => (
                          <button
                            key={reply}
                            type="button"
                            disabled={busy}
                            onClick={() => submitText(reply)}
                            className="fc-btn-secondary"
                            style={{ minHeight: 44, height: 44, padding: "0 14px", fontSize: 14 }}
                          >
                            {reply}
                          </button>
                        ))}
                      </div>
                    )}

                    {parsed?.meal && (
                      <MealActionCard
                        meal={parsed.meal}
                        ctx={ctx}
                        logged={Boolean(doneActions[`meal-${message.id}`])}
                        onLogged={() => markDone(`meal-${message.id}`)}
                      />
                    )}
                    {parsed?.reminder && (
                      <ReminderActionCard
                        reminder={parsed.reminder}
                        done={Boolean(doneActions[`rem-${message.id}`])}
                        onDone={() => markDone(`rem-${message.id}`)}
                      />
                    )}
                    {parsed?.workoutTweak && (
                      <WorkoutTweakActionCard
                        tweak={parsed.workoutTweak}
                        done={Boolean(doneActions[`tweak-${message.id}`])}
                        onDone={() => markDone(`tweak-${message.id}`)}
                      />
                    )}
                    {parsed?.water && (
                      <WaterActionCard
                        water={parsed.water}
                        done={Boolean(doneActions[`water-${message.id}`])}
                        onDone={() => markDone(`water-${message.id}`)}
                      />
                    )}
                    {parsed?.can && (
                      <CanActionCard
                        can={parsed.can}
                        ctx={ctx}
                        done={Boolean(doneActions[`can-${message.id}`])}
                        onDone={() => markDone(`can-${message.id}`)}
                      />
                    )}

                    {isLatestAssistant && followUps.length > 0 && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} aria-label="Follow-up suggestions">
                        {followUps.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={busy}
                            onClick={() => submitText(chip)}
                            style={{
                              minHeight: 48,
                              padding: "6px 12px",
                              borderRadius: 999,
                              border: "1px solid var(--fc-border-strong)",
                              background: "var(--fc-surface-2)",
                              color: "var(--fc-text)",
                              fontSize: 13,
                              fontWeight: 600,
                            }}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, borderTop: "1px solid var(--fc-border)", paddingTop: 8 }}>
                      <span style={{ ...F.sub, fontSize: 13 }}>Guidance, not medical advice.</span>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          aria-label="Helpful"
                          aria-pressed={fb === "up"}
                          onClick={() => { s.setCoachFeedback(message.id, "up"); toast.success("Feedback saved"); }}
                          style={{ width: 44, height: 44, minWidth: 44, minHeight: 44, borderRadius: 10, border: 0, background: fb === "up" ? "var(--fc-accent-soft)" : "var(--fc-surface-2)", color: fb === "up" ? "var(--fc-accent-text)" : "var(--fc-text-muted)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                        >
                          <ThumbUpIcon size={18} />
                        </button>
                        <button
                          type="button"
                          aria-label="Not helpful"
                          aria-pressed={fb === "down"}
                          onClick={() => { s.setCoachFeedback(message.id, "down"); toast.success("Feedback saved"); }}
                          style={{ width: 44, height: 44, minWidth: 44, minHeight: 44, borderRadius: 10, border: 0, background: fb === "down" ? "var(--fc-accent-soft)" : "var(--fc-surface-2)", color: fb === "down" ? "var(--fc-accent-text)" : "var(--fc-text-muted)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                        >
                          <ThumbDownIcon size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {(status === "submitted" || photoBusy) && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, ...F.body, color: "var(--fc-accent-text)", padding: "4px 0" }}>
              <span style={{ width: 32, height: 32, borderRadius: 999, background: "#5802ae", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                <FourMark size={18} color="#ffffff" className="fc-pulse" />
              </span>
              <span>{photoBusy ? "Estimating your meal..." : "4Core Coach is thinking..."}</span>
            </div>
          )}

          {errMsg && (
            <div role="alert" style={{ background: "var(--fc-danger-bg)", border: "1px solid var(--fc-danger)", color: "var(--fc-danger)", borderRadius: 10, padding: 12, ...F.body }}>
              {errMsg}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="fc-coach-composer">
        <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {activePrefs.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} aria-label="Active session context">
              {activePrefs.map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => s.removeCoachSessionPref(pref)}
                  aria-label={`Remove ${pref}`}
                  style={{
                    minHeight: 48,
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: "1px solid var(--fc-accent-text)",
                    background: "var(--fc-accent-soft)",
                    color: "var(--fc-accent-text)",
                    fontSize: 13,
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {pref} ×
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              submitText(input);
            }}
            style={{ display: "flex", gap: 8, alignItems: "flex-end" }}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Snap a meal photo"
              onChange={handleMealPhoto}
              style={{ display: "none" }}
            />
            <button
              type="button"
              aria-label="Snap a meal"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="fc-btn-secondary"
              style={{ width: 48, minWidth: 48, height: 48, minHeight: 48, padding: 0, flexShrink: 0 }}
              title="Snap a meal"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>
            <textarea
              ref={inputRef}
              aria-label="Message your coach"
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submitText(input);
                }
              }}
              placeholder="Ask about food, training or recovery..."
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 48,
                maxHeight: 132,
                borderRadius: 12,
                border: "1px solid var(--fc-border-strong)",
                background: "var(--fc-input-bg)",
                color: "var(--fc-text)",
                padding: "11px 14px",
                fontSize: 16,
                lineHeight: 1.45,
                fontFamily: "inherit",
                resize: "none",
              }}
            />
            {busy ? (
              <button type="button" className="fc-btn-secondary" style={{ height: 48, minHeight: 48, padding: "0 16px" }} onClick={() => stop()}>
                Stop
              </button>
            ) : (
              <button
                type="submit"
                className="fc-btn"
                disabled={!input.trim()}
                style={{ height: 48, minHeight: 48, padding: "0 18px", opacity: input.trim() ? 1 : 0.4 }}
              >
                Send
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
