import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import "../designs/4core-styles.css";
import { F, ToggleRow } from "@/components/fc/ui";
import { LOGO, ageOf, parseDob } from "@/lib/fc/data";
import { GOALS, goalLabel } from "@/lib/fc/goals";
import { programmeForGoal } from "@/lib/fc/programmes";
import { pageHead } from "@/lib/fc/head";
import { useDemo, useHydrated } from "@/lib/fc/store";

export const Route = createFileRoute("/onboarding")({
  head: pageHead("Get started", "Set up 4Core Rewards with your goal, age check and data choices."),
  component: Onboarding,
});

const white = { minHeight: 52, border: 0, borderRadius: 10, background: "#ffffff", color: "#000000", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 16 } as const;
const ghost = { minHeight: 52, border: "1px solid rgba(255,255,255,0.3)", borderRadius: 10, background: "transparent", color: "#ffffff", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 16 } as const;
const text = { minHeight: 48, border: 0, background: "transparent", color: "#d8d8d8", fontSize: 16 } as const;
const input = { height: 56, width: "100%", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 10, background: "#1a1a1a", color: "#ffffff", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 22, textAlign: "center", outline: "none" } as const;

function Onboarding() {
  const hydrated = useHydrated();
  const s = useDemo();
  const nav = useNavigate();
  const [dob, setDob] = useState(s.dob ?? { d: "", m: "", y: "" });
  const [err, setErr] = useState("");
  if (!hydrated) return <div className="fourcore-design" style={{ background: "#000000" }} />;
  if (s.onboarded) return <Navigate to="/today" />;

  const step = Math.min(3, s.onboardStep);
  const go = (next: number) => s.set({ onboardStep: next });
  const finish = () => {
    s.set({ onboarded: true, onboardStep: 0, profilePersonalised: false });
    void nav({ to: "/today" });
  };
  const skip = () => {
    s.skipToDemo();
    void nav({ to: "/today" });
  };
  const chooseGoal = (goal: (typeof GOALS)[number]["id"]) => {
    s.set({ profile: { ...s.profile, goal }, programmeId: programmeForGoal(goal).id, programmeWeek: 1 });
  };
  const checkGoal = () => {
    const date = parseDob(dob);
    if (!date) {
      setErr("Enter a real date. DD MM YYYY.");
      return;
    }
    if (ageOf(date) < 13) {
      setErr("You need to be 13 or over to use the app.");
      return;
    }
    setErr("");
    s.set({ dob });
    go(2);
  };

  return (
    <div className="fourcore-design" style={{ background: "#000000", color: "#ffffff" }}>
      <div style={{ width: "100%", maxWidth: 480, margin: "0 auto", padding: "clamp(20px,5vw,40px)", paddingBottom: "calc(clamp(20px,5vw,40px) + env(safe-area-inset-bottom))", minHeight: "100dvh", display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <img alt="4Core" src={LOGO} style={{ height: 22, width: "auto" }} />
          <button onClick={skip} style={{ ...text, padding: "0 4px", fontSize: 14 }}>Skip to demo</button>
        </div>
        <div style={{ display: "flex", gap: 6 }} aria-label={`Step ${step + 1} of 4`}>
          {[0, 1, 2, 3].map((index) => <div key={index} style={{ flex: 1, height: 4, borderRadius: 999, background: index <= step ? "#8a3ddb" : "#2a2a2a", transition: "background 220ms" }} />)}
        </div>

        <div key={step} className="fc-page" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 32 }}>
          {step === 0 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#d8bfff" }}>One serve. Every angle.</div>
                <h1 style={{ ...F.big, fontSize: "clamp(56px,15vw,80px)", margin: 0 }}>Every can counts.</h1>
                <p style={{ margin: 0, ...F.body, color: "#e8e8e8", textWrap: "pretty" }}>Open a can and scan the code under the tab. Bank points, track your fuel and get coaching that fits your goal.</p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <button className="fc-btn-light" style={white} onClick={() => go(1)}>Continue with Apple</button>
                <button style={ghost} onClick={() => go(1)}>Continue with Google</button>
                <button style={text} onClick={() => go(1)}>Use email instead</button>
                <div style={{ ...F.subDark, textAlign: "center" }}>Demo sign-in. No password needed.</div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#d8bfff" }}>Your goal</div>
                <h1 style={{ ...F.big, fontSize: "clamp(48px,12vw,68px)", margin: 0 }}>What are you working on?</h1>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  {GOALS.map((goal) => (
                    <button key={goal.id} aria-pressed={s.profile.goal === goal.id} onClick={() => chooseGoal(goal.id)} style={{ minHeight: 104, textAlign: "left", padding: 16, borderRadius: 12, border: s.profile.goal === goal.id ? "2px solid #d8bfff" : "1px solid rgba(255,255,255,0.25)", background: s.profile.goal === goal.id ? "#2a1245" : "#111111", color: "#ffffff", display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: 16 }}>{goal.label}</span>
                      <span style={{ fontSize: 14, color: "#d8d8d8", lineHeight: 1.4 }}>{goal.desc}</span>
                    </button>
                  ))}
                </div>
                <div>
                  <h2 style={{ ...F.bebas, margin: "0 0 6px" }}>Date of birth</h2>
                  <p style={{ ...F.subDark, margin: "0 0 12px" }}>Required for age-appropriate cans, offers and coaching.</p>
                  <div className="fc-dob" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.6fr", gap: 10 }}>
                    {(["d", "m", "y"] as const).map((key) => (
                      <label key={key} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                        <span style={{ ...F.bebas, color: "#d8d8d8" }}>{key === "d" ? "Day" : key === "m" ? "Month" : "Year"}</span>
                        <input inputMode="numeric" maxLength={key === "y" ? 4 : 2} placeholder={key === "d" ? "DD" : key === "m" ? "MM" : "YYYY"} value={dob[key]} onChange={(event) => { setErr(""); setDob({ ...dob, [key]: event.target.value.replace(/\D/g, "") }); }} style={{ ...input, borderColor: err ? "#eb0448" : "rgba(255,255,255,0.3)" }} />
                      </label>
                    ))}
                  </div>
                  {err && <div role="alert" style={{ color: "#ffffff", background: "#b40036", padding: "10px 12px", borderRadius: 8, fontSize: 14, marginTop: 10 }}>{err}</div>}
                  <button onClick={() => { setErr(""); setDob({ d: "14", m: "03", y: "1994" }); }} style={{ ...text, padding: 0, fontSize: 14, textDecoration: "underline" }}>Use demo date: 14 03 1994</button>
                </div>
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <button style={{ ...ghost, flex: 1 }} onClick={() => go(0)}>Back</button>
                <button className="fc-btn" style={{ flex: 2 }} onClick={checkGoal}>Continue</button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#d8bfff" }}>Your choices</div>
                <h1 style={{ ...F.big, fontSize: "clamp(48px,12vw,68px)", margin: 0 }}>You decide what we keep.</h1>
                <p style={{ margin: 0, ...F.body, color: "#e8e8e8" }}>Health data powers your coach. Marketing is separate and off by default. Change either later.</p>
                <div>
                  <ToggleRow dark title="Terms and privacy policy" desc="Required to use the app." on={s.consents.terms} onChange={(value) => s.set({ consents: { ...s.consents, terms: value } })} />
                  <ToggleRow dark title="Health, food and training data" desc="Required for personal fuel targets and coaching." on={s.consents.health} onChange={(value) => s.set({ consents: { ...s.consents, health: value } })} />
                  <ToggleRow dark title="Coarse location" desc="Optional. City-level only, attached to scans." on={s.consents.location} onChange={(value) => s.set({ consents: { ...s.consents, location: value } })} />
                  <ToggleRow dark title="Marketing offers and drops" desc="Optional. Offers, partner perks and flavour launches." on={s.consents.marketing} onChange={(value) => s.set({ consents: { ...s.consents, marketing: value } })} />
                </div>
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <button style={{ ...ghost, flex: 1 }} onClick={() => go(1)}>Back</button>
                <button className="fc-btn" style={{ flex: 2 }} disabled={!s.consents.terms || !s.consents.health} onClick={() => go(3)}>{s.consents.terms && s.consents.health ? "Continue" : "Accept required choices"}</button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ ...F.bebas, color: "#d8bfff" }}>Ready</div>
                <h1 style={{ ...F.big, fontSize: "clamp(56px,14vw,76px)", margin: 0 }}>Your day starts here.</h1>
                <p style={{ margin: 0, ...F.body, color: "#e8e8e8" }}>Goal: {goalLabel(s.profile.goal)}. We will use sensible starter targets until you personalise them.</p>
                <div style={{ border: "1px solid rgba(255,255,255,0.22)", borderRadius: 12, padding: 16 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>Next on Your day</div>
                  <p style={{ ...F.subDark, margin: "6px 0 0" }}>Add body stats, training days and diet when you are ready.</p>
                </div>
              </div>
              <button className="fc-btn" onClick={finish}>Open my day</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
