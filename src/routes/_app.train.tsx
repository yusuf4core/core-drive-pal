import { createFileRoute } from "@tanstack/react-router";
import { AppsList } from "@/components/fc/Apps";
import { CoachLabel, coachCaffeine } from "@/components/fc/Coach";
import { F, PageHeader, Tag, Toggle, body, card, grid } from "@/components/fc/ui";
import { ICONS } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { useCaffeine, useDemo } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/train")({
  head: pageHead("Training", "Your week of sessions, connected apps and rules-based coaching on caffeine timing."),
  component: Train,
});

const SESSIONS = [
  { d: "Thu", n: 24, t: "Strength · 58 min", can: "The Citrus One, 35 min before", load: "high" },
  { d: "Tue", n: 22, t: "Run · 6.2 km · 34 min", can: "", load: "moderate" },
  { d: "Mon", n: 21, t: "Strength · 62 min", can: "The Citrus One, 40 min before", load: "high" },
];

function Train() {
  const total = useCaffeine();
  const apple = useDemo((s) => s.apps.apple);
  const apps = useDemo((s) => s.apps);
  const set = useDemo((s) => s.set);
  const c = coachCaffeine(total);
  const coach = [
    { icon: ICONS.timing, label: "timing", title: "Your window is 30–60 minutes", body: "Caffeine peaks 30 to 60 minutes after you drink it. This morning your can landed 35 minutes before you started. Keep that." },
    { icon: ICONS.caffeine, label: "caffeine", title: c.title, body: c.body, dark: c.dark },
    { icon: ICONS.hydration, label: "hydration", title: "Top up after strength", body: "58 minutes at high load. Drink water steadily through the next couple of hours." },
    { icon: ICONS.whichCan, label: "which can", title: "Evening session? Go low or non", body: "Low-stim has 60mg, non-stim has none. Same protein and creatine. Both are on the way. Until then, keep your can to the morning." },
  ];
  const line = "1px solid rgba(0, 0, 0, 0.12)";
  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader eyebrow="Week of 21 September" title="Training" />
      <div style={body}>
        <div style={grid}>
          <div style={{ ...card, padding: "8px 24px 16px", gap: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0 8px" }}>
              <span style={F.bebas}>This week</span>
              {apple && <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 11, color: "#4a4a4a" }}>3 of your usual 4</span>}
            </div>
            {apple ? (
              SESSIONS.map((s) => (
                <div key={s.n} style={{ display: "flex", gap: 14, padding: "14px 0", borderTop: line, alignItems: "center" }}>
                  <div style={{ width: 44, flex: "0 0 auto", display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <span style={{ fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 13, letterSpacing: "0.14em", color: "#4a4a4a" }}>{s.d}</span>
                    <span style={{ ...F.big, fontSize: 28, lineHeight: 0.9 }}>{s.n}</span>
                  </div>
                  <div style={{ flex: "1 1 0%", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{s.t}</div>
                    <div style={{ fontSize: 13, color: s.can ? "#5802ae" : "#4a4a4a" }}>{s.can || "No 4Core logged"}</div>
                  </div>
                  <Tag>{s.load}</Tag>
                </div>
              ))
            ) : (
              <div style={{ padding: "14px 0", borderTop: line, fontSize: 15, color: "#4a4a4a", lineHeight: 1.45 }}>No sessions yet. Connect Apple Health below.</div>
            )}
          </div>
          <div style={{ ...card, padding: "8px 24px 8px", gap: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0 8px", gap: 12 }}>
              <span style={F.bebas}>Connected apps</span>
              {apple && (
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 11, color: "#4a4a4a" }}>
                  apple health <Toggle on={apps.apple} onChange={(v) => set({ apps: { ...apps, apple: v } })} label="Apple Health sync" />
                </span>
              )}
            </div>
            <AppsList />
          </div>
          <div style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: 16 }}>
            <CoachLabel icon={ICONS.coach} label="Coach" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 16 }}>
              {coach.map((k) => (
                <div key={k.label} style={{ ...card, background: k.dark ? "#000000" : "#ffffff", color: k.dark ? "#ffffff" : "#000000" }}>
                  <CoachLabel icon={k.icon} label={k.label} dark={k.dark} />
                  <div style={{ ...F.big, fontSize: 30, lineHeight: 0.95 }}>{k.title}</div>
                  <div style={{ fontSize: 15, lineHeight: 1.5, textWrap: "pretty" }}>{k.body}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 13, color: "#4a4a4a" }}>Rules-based guidance from your logs and sessions. Not medical advice.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
