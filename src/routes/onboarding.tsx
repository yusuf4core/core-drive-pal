import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import "../designs/4core-styles.css";
import { AppsList } from "@/components/fc/Apps";
import { F, ToggleRow } from "@/components/fc/ui";
import { LOGO, ageOf, parseDob } from "@/lib/fc/data";
import { ACTIVITIES, DIETS, GOALS, computeTargets } from "@/lib/fc/goals";
import { programmeForGoal } from "@/lib/fc/programmes";
import { pageHead } from "@/lib/fc/head";
import { useDemo, useHydrated, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/onboarding")({
  head: pageHead("Get started", "Set up 4Core Rewards: age check, data choices and training apps."),
  component: Onboarding,
});

const white = { height: 52, border: 0, borderRadius: 8, background: "#ffffff", color: "#000000", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 16 } as const;
const ghost = { height: 52, border: "1px solid rgba(255, 255, 255, 0.16)", borderRadius: 8, background: "transparent", color: "#ffffff", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 16 } as const;
const text = { height: 44, border: 0, background: "transparent", color: "#bfbfbf", fontSize: 15 } as const;
const input = { height: 60, width: "100%", border: "1px solid rgba(255, 255, 255, 0.16)", borderRadius: 8, background: "#1a1a1a", color: "#ffffff", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 24, textAlign: "center", outline: "none" } as const;

function Onboarding() {
  const ok = useHydrated();
  const s = useDemo();
  const nav = useNavigate();
  const [dob, setDob] = useState(s.dob ?? { d: "", m: "", y: "" });
  const [err, setErr] = useState("");
  if (!ok) return <div className="fourcore-design" style={{ background: "#000" }} />;
  if (s.onboarded) return <Navigate to="/today" />;
  const step = s.onboardStep;
  const go = (n: number) => s.set({ onboardStep: n });
  const finish = () => { s.set({ onboarded: true, onboardStep: 0 }); nav({ to: "/today" }); };
  const skip = () => { s.skipToDemo(); nav({ to: "/today" }); };

  const checkDob = () => {
    const dt = parseDob(dob);
    if (!dt) return setErr("Enter a real date. DD MM YYYY.");
    if (ageOf(dt) < 13) return setErr("You need to be 13 or over to use the app.");
    setErr("");
    s.set({ dob });
    go(2);
  };

  return (
    <div className="fourcore-design" style={{ background: "#000000", color: "#ffffff" }}>
      <div style={{ width: "100%", maxWidth: 480, margin: "0 auto", padding: "clamp(20px, 5vw, 40px)", paddingBottom: "calc(clamp(20px, 5vw, 40px) + env(safe-area-inset-bottom))", minHeight: "100dvh", display: "flex", flexDirection: "column", gap: 32 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <img alt="4Core" src={LOGO} style={{ height: 22, width: "auto" }} />
          <button onClick={skip} style={{ ...text, padding: "0 4px", fontSize: 14 }}>Skip to demo</button>
        </div>
        <div style={{ display: "flex", gap: 6 }} aria-label={`Step ${step + 1} of 5`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{ flex: "1 1 0%", height: 3, borderRadius: 2, background: i <= step ? "#5802ae" : "#1a1a1a", transition: "background 320ms cubic-bezier(0.22,1,0.36,1)" }} />
          ))}
        </div>
        <div key={step} className="fc-page" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 40 }}>
          {step === 0 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#b68cff" }}>One serve. Every angle.</div>
                <div style={{ ...F.big, fontSize: "clamp(64px, 16vw, 96px)" }}>Every can counts.</div>
                <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5, color: "#e8e8e8", textWrap: "pretty" }}>Open a can and scan the code under the tab. Bank points toward free cans, and see exactly what's gone into your day.</p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <button className="fc-btn-light" style={white} onClick={() => go(1)}>Continue with Apple</button>
                <button style={ghost} onClick={() => go(1)}>Continue with Google</button>
                <button style={text} onClick={() => go(1)}>Use email instead</button>
                <div style={{ ...F.ocr, color: "#bfbfbf", textAlign: "center" }}>Already scanned on the web? Sign in and your points carry over.</div>
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#b68cff" }}>Step 1 of 4 · Age check</div>
                <div style={{ ...F.big, fontSize: "clamp(56px, 13vw, 80px)" }}>When were you born?</div>
                <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#e8e8e8" }}>High-stim and low-stim contain caffeine. From April 2027 they're 16+ in the UK. We ask once.</p>
                <div className="fc-dob" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.6fr", gap: 10 }}>
                  {(["d", "m", "y"] as const).map((k) => (
                    <label key={k} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                      <span style={{ fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 13, letterSpacing: "0.22em", color: "#bfbfbf" }}>{k === "d" ? "Day" : k === "m" ? "Month" : "Year"}</span>
                      <input inputMode="numeric" maxLength={k === "y" ? 4 : 2} placeholder={k === "d" ? "DD" : k === "m" ? "MM" : "YYYY"} value={dob[k]} onChange={(e) => { setErr(""); setDob({ ...dob, [k]: e.target.value.replace(/\D/g, "") }); }} style={{ ...input, borderColor: err ? "#eb0448" : "rgba(255, 255, 255, 0.16)" }} />
                    </label>
                  ))}
                </div>
                {err && <div role="alert"><span style={{ color: "#ffffff", background: "#eb0448", padding: "2px 6px", borderRadius: 2, fontSize: 13 }}>{err}</span></div>}
                <button onClick={() => { setErr(""); setDob({ d: "14", m: "03", y: "1994" }); }} style={{ alignSelf: "flex-start", ...F.ocr, height: 44, border: "1px dashed rgba(255,255,255,.3)", borderRadius: 2, background: "transparent", color: "#bfbfbf", padding: "0 10px" }}>
                  demo: fill 14 03 1994
                </button>
              </div>
              <button className="fc-btn" onClick={checkDob}>Continue</button>
            </>
          )}
          {step === 2 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#b68cff" }}>Step 2 of 4 · Your data</div>
                <div style={{ ...F.big, fontSize: "clamp(56px, 13vw, 80px)" }}>You decide what we keep.</div>
                <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#e8e8e8" }}>Stored in the UK. Change any of this later in Profile.</p>
                <div>
                  <ToggleRow dark title="Terms and privacy policy" desc="Required to create an account." on={s.consents.terms} onChange={(v) => s.set({ consents: { ...s.consents, terms: v } })} />
                  <ToggleRow dark title="Health, food and training data" desc="We use your food, body and training data to coach you. You can delete it any time." on={s.consents.health} onChange={(v) => s.set({ consents: { ...s.consents, health: v } })} />
                  <ToggleRow dark title="Coarse location" desc="City-level only, attached to scans." on={s.consents.location} onChange={(v) => s.set({ consents: { ...s.consents, location: v } })} />
                  <ToggleRow dark title="Marketing offers and drops" desc="Optional. Promotional offers, partner perks and new flavour launches." on={s.consents.marketing} onChange={(v) => s.set({ consents: { ...s.consents, marketing: v } })} />
                </div>
              </div>
              <button className="fc-btn" disabled={!s.consents.terms} onClick={() => go(3)}>
                {s.consents.terms ? "Continue" : "Accept the terms to continue"}
              </button>
            </>
          )}
          {step === 3 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#b68cff" }}>Step 3 of 4 · Training</div>
                <div style={{ ...F.big, fontSize: "clamp(56px, 13vw, 80px)" }}>Bring your sessions.</div>
                <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#e8e8e8" }}>We read workouts so your intake sits next to your training. Caffeine timing, hydration, which can for which session.</p>
                <AppsList dark />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <button className="fc-btn" onClick={() => go(4)}>Continue</button>
                <button style={text} onClick={() => go(4)}>Skip for now</button>
              </div>
            </>
          )}
          {step === 4 && (() => {
            const p = s.profile;
            const setP = (patch: Partial<typeof p>) => {
              const nextProfile = { ...p, ...patch };
              const nextProg = patch.goal ? programmeForGoal(patch.goal).id : s.programmeId;
              s.set({ profile: nextProfile, programmeId: nextProg, programmeWeek: 1 });
            };
            const preview = computeTargets(p, userAge(s.dob), true);
            const suggestedProg = programmeForGoal(p.goal);
            return (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  <div style={{ ...F.bebas, color: "#b68cff" }}>Step 4 of 4 · Your goal</div>
                  <div style={{ ...F.big, fontSize: "clamp(52px, 12vw, 76px)" }}>What are you training for?</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {GOALS.map((g) => (
                      <button
                        key={g.id}
                        aria-pressed={p.goal === g.id}
                        onClick={() => setP({ goal: g.id })}
                        style={{
                          textAlign: "left",
                          padding: 14,
                          borderRadius: 10,
                          border: p.goal === g.id ? "2px solid #b68cff" : "1px solid rgba(255,255,255,0.16)",
                          background: p.goal === g.id ? "#1a0a2e" : "#111111",
                          color: "#ffffff",
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                        }}
                      >
                        <span style={{ fontWeight: 700, fontSize: 15 }}>{g.label}</span>
                        <span style={{ fontSize: 12, color: "#bfbfbf", lineHeight: 1.3 }}>{g.desc}</span>
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ ...F.bebas, fontSize: 12, color: "#bfbfbf" }}>Sex</span>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        {(["male", "female"] as const).map((sx) => (
                          <button
                            key={sx}
                            aria-pressed={p.sex === sx}
                            onClick={() => setP({ sex: sx })}
                            style={{
                              height: 48,
                              borderRadius: 8,
                              border: p.sex === sx ? "2px solid #b68cff" : "1px solid rgba(255,255,255,0.16)",
                              background: p.sex === sx ? "#1a0a2e" : "#1a1a1a",
                              color: "#ffffff",
                              fontWeight: 600,
                              fontSize: 13,
                            }}
                          >
                            {sx === "male" ? "M" : "F"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ ...F.bebas, fontSize: 12, color: "#bfbfbf" }}>Height cm</span>
                      <input
                        inputMode="numeric"
                        value={p.heightCm}
                        onChange={(e) => setP({ heightCm: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                        style={{ ...input, height: 48, fontSize: 18 }}
                      />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ ...F.bebas, fontSize: 12, color: "#bfbfbf" }}>Weight kg</span>
                      <input
                        inputMode="numeric"
                        value={p.weightKg}
                        onChange={(e) => setP({ weightKg: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                        style={{ ...input, height: 48, fontSize: 18 }}
                      />
                    </label>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ ...F.bebas, fontSize: 12, color: "#bfbfbf" }}>Activity level</span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {ACTIVITIES.map((a) => (
                        <button
                          key={a.id}
                          aria-pressed={p.activity === a.id}
                          onClick={() => setP({ activity: a.id })}
                          style={{
                            height: 40,
                            padding: "0 12px",
                            borderRadius: 8,
                            border: p.activity === a.id ? "2px solid #b68cff" : "1px solid rgba(255,255,255,0.16)",
                            background: p.activity === a.id ? "#1a0a2e" : "#1a1a1a",
                            color: "#ffffff",
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ ...F.bebas, fontSize: 13, color: "#bfbfbf" }}>Training days / week</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <button
                        aria-label="Fewer training days"
                        onClick={() => setP({ trainingDays: Math.max(1, p.trainingDays - 1) })}
                        style={{ width: 44, height: 44, borderRadius: 8, border: "1px solid rgba(255,255,255,0.2)", background: "#1a1a1a", color: "#ffffff", fontSize: 20 }}
                      >
                        -
                      </button>
                      <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 20, width: 28, textAlign: "center" }}>{p.trainingDays}</span>
                      <button
                        aria-label="More training days"
                        onClick={() => setP({ trainingDays: Math.min(7, p.trainingDays + 1) })}
                        style={{ width: 44, height: 44, borderRadius: 8, border: "1px solid rgba(255,255,255,0.2)", background: "#1a1a1a", color: "#ffffff", fontSize: 20 }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ ...F.bebas, fontSize: 12, color: "#bfbfbf" }}>Diet</span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {DIETS.map((d) => (
                        <button
                          key={d.id}
                          aria-pressed={p.diet === d.id}
                          onClick={() => setP({ diet: d.id })}
                          style={{
                            height: 40,
                            padding: "0 12px",
                            borderRadius: 8,
                            border: p.diet === d.id ? "2px solid #b68cff" : "1px solid rgba(255,255,255,0.16)",
                            background: p.diet === d.id ? "#1a0a2e" : "#1a1a1a",
                            color: "#ffffff",
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ border: "1px solid rgba(255,255,255,0.16)", borderRadius: 10, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <span style={{ ...F.ocr, color: "#b68cff" }}>training day target</span>
                      <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13 }}>
                        {preview.kcal} kcal · {preview.protein}g P
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "#bfbfbf" }}>
                      Suggested programme: <strong style={{ color: "#ffffff" }}>{suggestedProg.name}</strong>
                    </div>
                  </div>
                </div>
                <button className="fc-btn" onClick={finish}>Start</button>
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
