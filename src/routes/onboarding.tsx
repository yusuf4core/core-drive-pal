import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import "../designs/4core-styles.css";
import { AppsList } from "@/components/fc/Apps";
import { F, ToggleRow } from "@/components/fc/ui";
import { LOGO, ageOf, parseDob } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { useDemo, useHydrated } from "@/lib/fc/store";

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
        <div style={{ display: "flex", gap: 6 }} aria-label={`Step ${step + 1} of 4`}>
          {[0, 1, 2, 3].map((i) => (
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
                <div style={{ ...F.bebas, color: "#b68cff" }}>Step 1 of 3 · Age check</div>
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
                <div style={{ ...F.bebas, color: "#b68cff" }}>Step 2 of 3 · Your data</div>
                <div style={{ ...F.big, fontSize: "clamp(56px, 13vw, 80px)" }}>You decide what we keep.</div>
                <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#e8e8e8" }}>Stored in the UK. Change any of this later in Profile.</p>
                <div>
                  <ToggleRow dark title="Terms and privacy policy" desc="Required to create an account." on={s.consents.terms} onChange={(v) => s.set({ consents: { ...s.consents, terms: v } })} />
                  <ToggleRow dark title="Health and intake data" desc="Your intake log, plus workouts from apps you connect." on={s.consents.health} onChange={(v) => s.set({ consents: { ...s.consents, health: v } })} />
                  <ToggleRow dark title="Coarse location" desc="City-level only, attached to scans." on={s.consents.location} onChange={(v) => s.set({ consents: { ...s.consents, location: v } })} />
                  <ToggleRow dark title="News and drops by email" desc="New flavours and launches." on={s.consents.marketing} onChange={(v) => s.set({ consents: { ...s.consents, marketing: v } })} />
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
                <div style={{ ...F.bebas, color: "#b68cff" }}>Step 3 of 3 · Training</div>
                <div style={{ ...F.big, fontSize: "clamp(56px, 13vw, 80px)" }}>Bring your sessions.</div>
                <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#e8e8e8" }}>We read workouts so your intake sits next to your training. Caffeine timing, hydration, which can for which session.</p>
                <AppsList dark />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <button className="fc-btn" onClick={finish}>Start</button>
                <button style={text} onClick={finish}>Skip for now</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
