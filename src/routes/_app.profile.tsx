import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Chip, F, Sheet, ToggleRow, body, card, grid } from "@/components/fc/ui";
import { FOUNDATION } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { initialData, isUnder16, useDemo } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/profile")({
  head: pageHead("Profile", "Your account, age check, consents, notifications and 4Core Foundation impact."),
  component: Profile,
});

function Profile() {
  const s = useDemo();
  const nav = useNavigate();
  const [sheet, setSheet] = useState<"data" | "delete" | null>(null);
  const under16 = isUnder16(s.dob);
  const n = 25 + s.scans;
  const dob = s.dob ? `${s.dob.d.padStart(2, "0")}/${s.dob.m.padStart(2, "0")}/${s.dob.y}` : "not set";
  const setC = (k: keyof typeof s.consents) => (v: boolean) => s.set({ consents: { ...s.consents, [k]: v } });
  const setN = (k: keyof typeof s.notif) => (v: boolean) => s.set({ notif: { ...s.notif, [k]: v } });
  const outline = { height: 44, padding: "0 16px", borderRadius: 8, border: "1px solid #000000", background: "transparent", fontWeight: 600, fontSize: 14 } as const;

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <div style={{ background: "#000000", color: "#ffffff", padding: "clamp(20px, 4vw, 48px)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", alignItems: "center", gap: 20, minWidth: 0 }}>
          <div style={{ width: 72, height: 72, flexShrink: 0, borderRadius: 999, background: "#5802ae", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 800, fontSize: 24 }}>
            {s.name.split(" ").map((w) => w[0]).join("")}
          </div>
          <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ ...F.big, fontSize: "clamp(40px, 8vw, 64px)" }}>{s.name}</div>
            <div style={{ fontSize: 14, color: "#bfbfbf", overflowWrap: "anywhere" }}>{s.email} · Sign in with Apple</div>
          </div>
        </div>
      </div>
      <div style={body}>
        <div style={grid}>
          <div style={{ ...card, background: "#5802ae", color: "#ffffff", flexDirection: "row", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
            <img alt="4Core Foundation" src={FOUNDATION} style={{ height: 56, width: "auto" }} />
            <div style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ ...F.big, fontSize: 30, lineHeight: 0.95 }}>Your {n} cans put £{(n * 0.05).toFixed(2)} into the Foundation.</div>
              <div style={{ fontSize: 14, color: "#bfbfbf", lineHeight: 1.45 }}>5p from every can funds performance nutrition for young athletes who can't afford it.</div>
            </div>
          </div>
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Age</span>
              <Chip color={under16 ? "#ef6003" : "#56d402"}>{under16 ? "under 16" : "16+ verified"}</Chip>
            </div>
            <div style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13, color: "#4a4a4a" }}>Born {dob}</div>
            <div style={{ fontSize: 15, lineHeight: 1.45 }}>
              {under16 ? "High-stim and low-stim cans earn no points and can't be claimed. Non-stim is fully available." : "Full range available, including high-stim and low-stim."}
            </div>
          </div>
          <div style={card}>
            <span style={F.bebas}>Your data</span>
            <div style={{ fontSize: 15, lineHeight: 1.45, color: "#4a4a4a" }}>Held in the UK, encrypted. Yours to take or remove.</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button style={outline} onClick={() => setSheet("data")}>Download my data</button>
              <button style={{ ...outline, borderColor: "#eb0448", color: "#eb0448" }} onClick={() => setSheet("delete")}>Delete account</button>
            </div>
          </div>
          <div style={{ ...card, padding: "8px 24px", gap: 0 }}>
            <div style={{ padding: "16px 0 8px", ...F.bebas }}>Consents</div>
            <ToggleRow title="Health and intake data" desc="Your intake log, plus workouts from apps you connect." on={s.consents.health} onChange={setC("health")} />
            <ToggleRow title="Coarse location" desc="City-level only, attached to scans." on={s.consents.location} onChange={setC("location")} />
            <ToggleRow title="News and drops by email" desc="New flavours and launches." on={s.consents.marketing} onChange={setC("marketing")} />
          </div>
          <div style={{ ...card, padding: "8px 24px", gap: 0 }}>
            <div style={{ padding: "16px 0 8px", ...F.bebas }}>Notifications</div>
            <ToggleRow title="Streak at risk" desc="A nudge if your weekly streak is about to lapse." on={s.notif.streak} onChange={setN("streak")} />
            <ToggleRow title="Points milestones" desc="When a reward unlocks." on={s.notif.milestones} onChange={setN("milestones")} />
            <ToggleRow title="New flavour drops" desc="When a new SKU launches." on={s.notif.drops} onChange={setN("drops")} />
            <ToggleRow title="Check-in emails" desc="If you haven't scanned in a while." on={s.notif.checkin} onChange={setN("checkin")} />
          </div>
          <div style={{ ...card, padding: "8px 24px 20px", gap: 12, border: "1px dashed rgba(0,0,0,.24)" }}>
            <div style={{ padding: "16px 0 0", ...F.bebas, color: "#4a4a4a" }}>Demo</div>
            <ToggleRow title="Demo: offline" desc="Scans queue and award 0 pts until you're back online." on={s.offline} onChange={(v) => s.set({ offline: v })} />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button style={outline} onClick={() => { s.set({ onboarded: false, onboardStep: 0 }); nav({ to: "/onboarding" }); }}>Replay onboarding</button>
              <button style={outline} onClick={() => { s.set({ ...initialData(), onboarded: true, dob: { d: "14", m: "03", y: "1994" } }); nav({ to: "/today" }); }}>Reset demo</button>
            </div>
          </div>
        </div>
      </div>
      <Sheet open={sheet === "data"} onClose={() => setSheet(null)} title="Download my data">
        <div style={{ ...F.big, fontSize: 36, lineHeight: 0.95 }}>Export on its way.</div>
        <div style={{ fontSize: 15, lineHeight: 1.5, color: "#4a4a4a" }}>We'll email a copy of your account, scans, intake log and consents to {s.email} within 24 hours.</div>
        <button className="fc-btn" onClick={() => setSheet(null)}>Done</button>
      </Sheet>
      <Sheet open={sheet === "delete"} onClose={() => setSheet(null)} title="Delete account">
        <div style={{ ...F.big, fontSize: 36, lineHeight: 0.95 }}>Delete everything?</div>
        <div style={{ fontSize: 15, lineHeight: 1.5, color: "#4a4a4a" }}>Your {s.points} points, scans, intake log and claimed rewards go for good. This can't be undone.</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <button className="fc-btn" style={{ padding: 0 }} onClick={() => setSheet(null)}>Keep it</button>
          <button onClick={() => { s.reset(); nav({ to: "/onboarding" }); }} style={{ height: 52, borderRadius: 8, border: "1px solid #eb0448", background: "transparent", color: "#eb0448", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 16 }}>Delete</button>
        </div>
      </Sheet>
    </div>
  );
}
