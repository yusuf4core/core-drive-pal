import { createFileRoute, Link, Navigate, Outlet } from "@tanstack/react-router";
import "../designs/4core-styles.css";
import { Icon, TAB_ICONS, F } from "@/components/fc/ui";
import { NotificationScheduler, PushBanner } from "@/components/fc/NotificationCenter";
import { LOGO } from "@/lib/fc/data";
import { useDemo, useHydrated } from "@/lib/fc/store";

export const Route = createFileRoute("/_app")({ component: AppLayout });

const TABS = [
  { to: "/today", label: "Today", key: "today" },
  { to: "/intake", label: "Fuel", key: "intake" },
  { to: "/scan", label: "Scan", key: "scan" },
  { to: "/train", label: "Train", key: "train" },
  { to: "/coach", label: "Coach", key: "coach" },
] as const;

const SIDE_EXTRA = [
  { to: "/rewards", label: "Rewards", key: "rewards" },
  { to: "/profile", label: "Profile", key: "profile" },
] as const;

function AppLayout() {
  const ok = useHydrated();
  const onboarded = useDemo((s) => s.onboarded);
  const points = useDemo((s) => s.points);
  if (!ok) return <div className="fourcore-design" />;
  if (!onboarded) return <Navigate to="/onboarding" />;
  return (
    <div className="fourcore-design">
      <PushBanner />
      <NotificationScheduler />
      <aside className="fc-side" aria-label="Main">
        <img alt="4Core" src={LOGO} style={{ height: 22, width: "auto", alignSelf: "flex-start", marginLeft: 14 }} />
        <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {[...TABS, ...SIDE_EXTRA].map((t) => (
            <Link key={t.to} to={t.to} className="fc-side-link" activeProps={{ className: "active" }}>
              <Icon d={TAB_ICONS[t.key]} />
              {t.label}
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: "auto", padding: "0 14px", display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ ...F.big, fontSize: 56, lineHeight: 0.85 }}>{points}</span>
          <span style={{ ...F.bebas, fontSize: 13, color: "#bfbfbf" }}>Lifetime points</span>
        </div>
      </aside>
      <main className="fc-main">
        <Outlet />
      </main>
      <nav className="fc-tabbar" aria-label="Tabs">
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} className="fc-tab" activeProps={{ className: "active" }}>
            <span className="bar" />
            {t.key === "scan" ? (
              <span className="scan">
                <Icon d={TAB_ICONS.scan} />
              </span>
            ) : (
              <span style={{ display: "flex", width: 24, height: 24, alignItems: "center", justifyContent: "center" }}>
                <Icon d={TAB_ICONS[t.key]} />
              </span>
            )}
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
