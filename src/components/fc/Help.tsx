import { useMemo, useState } from "react";
import { CloseIcon, HelpIcon, InfoIcon, SearchIcon } from "./icons";
import { F, Sheet, card } from "./ui";
import { GLOSSARY, GLOSSARY_CATEGORIES, glossaryById, type GlossaryCategory, type GlossaryEntry } from "@/lib/fc/glossary";
import { useDemo } from "@/lib/fc/store";

export function InfoButton({
  termId,
  label,
  dark = false,
}: {
  termId: string;
  label?: string | undefined;
  dark?: boolean | undefined;
}) {
  const [open, setOpen] = useState(false);
  const entry = glossaryById(termId);
  if (!entry) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={label ?? `What is ${entry.term}?`}
        className="fc-info-btn"
        style={{
          width: 44,
          height: 44,
          minHeight: 44,
          padding: 0,
          margin: "-10px -8px",
          border: 0,
          borderRadius: 999,
          background: "transparent",
          color: dark ? "#d8d8d8" : "var(--fc-text-muted)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          verticalAlign: "middle",
          flexShrink: 0,
        }}
      >
        <InfoIcon size={18} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={entry.term}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <p style={{ ...F.body, margin: 0, fontWeight: 600 }}>{entry.definition}</p>
          <div style={{ background: "var(--fc-surface-2)", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ ...F.label, color: "var(--fc-accent-text)" }}>Why it matters</span>
            <p style={{ ...F.body, fontSize: 15, margin: 0 }}>{entry.why}</p>
          </div>
          <div style={{ border: "1px solid var(--fc-border)", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={F.label}>Example</span>
            <p style={{ ...F.sub, margin: 0, color: "var(--fc-text)" }}>{entry.example}</p>
          </div>
        </div>
      </Sheet>
    </>
  );
}

export function FirstRunTip({ id, text }: { id: string; text: string }) {
  const dismissed = useDemo((s) => s.dismissedTips.includes(id));
  const dismissTip = useDemo((s) => s.dismissTip);
  if (dismissed) return null;

  return (
    <div
      role="note"
      style={{
        background: "var(--fc-accent-soft)",
        border: "1px solid var(--fc-accent-text)",
        borderRadius: 12,
        padding: "10px 12px 10px 14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <HelpIcon size={18} color="var(--fc-accent-text)" />
        <span style={{ ...F.sub, color: "var(--fc-text)", fontSize: 14 }}>{text}</span>
      </div>
      <button
        type="button"
        aria-label="Dismiss tip"
        onClick={() => dismissTip(id)}
        style={{
          width: 44,
          height: 44,
          minHeight: 44,
          border: 0,
          borderRadius: 999,
          background: "transparent",
          color: "var(--fc-text-muted)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <CloseIcon size={18} />
      </button>
    </div>
  );
}

const HOW_IT_WORKS = [
  {
    title: "4 Cores",
    body: "Close Energy (calories and protein), Performance (your planned session or rest day), Hydration (water plus 330 ml per 4Core can) and Recovery (8h sleep and 60+ readiness). Closing all four gives a Perfect day and +50 XP.",
  },
  {
    title: "Points vs XP",
    body: "Points come from scanning the code under the pull tab on a 4Core can and unlock free cans. XP comes only from healthy habits like logging food, water, training and rest days. You never need to drink more cans to level up.",
  },
  {
    title: "Streaks",
    body: "Do at least one healthy action each day to keep your streak going. Planned rest days count. Freezes protect a missed day, and once a month you can repair a broken streak within 48 hours.",
  },
  {
    title: "Leagues",
    body: "Every week, 30 people compete on weekly XP across six tiers from Bronze to Apex. Top 7 move up a tier, bottom 5 drop a tier, and top finishers earn bonus points.",
  },
];

export function HelpSection() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<GlossaryCategory | "all">("all");
  const [selected, setSelected] = useState<GlossaryEntry | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        item.why.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <section style={card}>
        <h2 style={{ ...F.title, fontSize: 20, margin: 0 }}>How 4Core works</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 12 }}>
          {HOW_IT_WORKS.map((item) => (
            <div key={item.title} style={{ background: "var(--fc-surface-2)", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{item.title}</div>
              <p style={{ ...F.sub, margin: 0 }}>{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ ...F.title, fontSize: 20, margin: 0 }}>Glossary</h2>
          <span style={F.sub}>{filtered.length} terms</span>
        </div>
        <label style={{ position: "relative", display: "block" }}>
          <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--fc-text-muted)", display: "inline-flex" }}>
            <SearchIcon size={18} />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search RPE, HRV, macros, XP..."
            aria-label="Search glossary"
            style={{
              width: "100%",
              height: 48,
              padding: "0 14px 0 42px",
              borderRadius: 10,
              border: "1px solid var(--fc-border-strong)",
              background: "var(--fc-input-bg)",
              color: "var(--fc-text)",
              fontSize: 16,
            }}
          />
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {GLOSSARY_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                aria-pressed={active}
                style={{
                  minHeight: 44,
                  padding: "0 14px",
                  borderRadius: 999,
                  border: active ? "1px solid #5802ae" : "1px solid var(--fc-border-strong)",
                  background: active ? "#5802ae" : "var(--fc-surface)",
                  color: active ? "#ffffff" : "var(--fc-text)",
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
        {filtered.length === 0 ? (
          <p style={{ ...F.sub, margin: "8px 0 0" }}>No terms matched "{query}".</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="fc-row-btn"
                onClick={() => setSelected(item)}
                style={{
                  borderTop: idx === 0 ? 0 : "1px solid var(--fc-border)",
                  padding: "14px 4px",
                  alignItems: "flex-start",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{item.term}</div>
                  <div style={{ ...F.sub, marginTop: 4 }}>{item.definition}</div>
                </div>
                <span style={{ color: "var(--fc-text-muted)", fontSize: 18, paddingTop: 2 }}>›</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <Sheet open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.term ?? ""}>
        {selected && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ ...F.body, margin: 0, fontWeight: 600 }}>{selected.definition}</p>
            <div style={{ background: "var(--fc-surface-2)", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ ...F.label, color: "var(--fc-accent-text)" }}>Why it matters</span>
              <p style={{ ...F.body, fontSize: 15, margin: 0 }}>{selected.why}</p>
            </div>
            <div style={{ border: "1px solid var(--fc-border)", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={F.label}>Example</span>
              <p style={{ ...F.sub, margin: 0, color: "var(--fc-text)" }}>{selected.example}</p>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}