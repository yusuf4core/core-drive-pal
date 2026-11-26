import { createFileRoute, Link, Navigate, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import "../designs/4core-styles.css";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { Icon, TAB_ICONS, F } from "@/components/fc/ui";
import { NotificationScheduler, PushBanner } from "@/components/fc/NotificationCenter";
import { QuickActionSheet } from "@/components/fc/QuickActionSheet";
import { LOGO } from "@/lib/fc/data";
import { useDemo, useHydrated } from "@/lib/fc/store";

export const Route = createFileRoute("/_app")({ component: AppLayout });

const SIDE_TABS = [
  { to: "/today", label: "Today", key: "today" },
  { to: "/intake", label: "Fuel", key: "intake" },
  { to: "/train", label: "Train", key: "train" },
  { to: "/coach", label: "Coach", key: "coach" },
  { to: "/rewards", label: "Rewards", key: "rewards" },
  { to: "/profile", label: "Profile", key: "profile" },
] as const;

const MOBILE_LEFT = [
  { to: "/today", label: "Today", key: "today" },
  { to: "/intake", label: "Fuel", key: "intake" },
] as const;

const MOBILE_RIGHT = [
  { to: "/train", label: "Train", key: "train" },
  { to: "/coach", label: "Coach", key: "coach" },
] as const;

function AppLayout() {
  const ok = useHydrated();
  const onboarded = useDemo((s) => s.onboarded);
  const points = useDemo((s) => s.points);
  const [quickOpen, setQuickOpen] = useState(false);
  const [foodOpen, setFoodOpen] = useState(false);
  if (!ok) return <div className="fourcore-design" />;
  if (!onboarded) return <Navigate to="/onboarding" />;
  return (
    <div className="fourcore-design">
      <PushBanner />
      <NotificationScheduler />
      <aside className="fc-side" aria-label="Main">
        <img alt="4Core" src={LOGO} style={{ height: 22, width: "auto", alignSelf: "flex-start", marginLeft: 14 }} />
        <button
          type="button"
          className="fc-btn"
          onClick={() => setQuickOpen(true)}
          style={{ height: 48, padding: "0 16px", justifyContent: "center", width: "100%" }}
        >
          <Icon d={TAB_ICONS.plus} size={18} />
          Quick log
        </button>
        <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {SIDE_TABS.map((t) => (
            <Link key={t.to} to={t.to} className="fc-side-link" activeProps={{ className: "active" }}>
              <Icon d={TAB_ICONS[t.key]} />
              {t.label}
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: "auto", padding: "0 14px", display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ ...F.num, fontSize: 32 }}>{points}</span>
          <span style={{ ...F.bebas, color: "#d8d8d8" }}>Lifetime points</span>
        </div>
      </aside>
      <main className="fc-main">
        <Outlet />
      </main>
      <nav className="fc-tabbar" aria-label="Tabs">
        {MOBILE_LEFT.map((t) => (
          <Link key={t.to} to={t.to} className="fc-tab" activeProps={{ className: "active" }}>
            <span className="bar" />
            <span style={{ display: "flex", width: 24, height: 24, alignItems: "center", justifyContent: "center" }}>
              <Icon d={TAB_ICONS[t.key]} />
            </span>
            <span>{t.label}</span>
          </Link>
        ))}
        <button
          type="button"
          className="fc-tab"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(true)}
        >
          <span className="scan">
            <Icon d={TAB_ICONS.plus} />
          </span>
          <span>Log</span>
        </button>
        {MOBILE_RIGHT.map((t) => (
          <Link key={t.to} to={t.to} className="fc-tab" activeProps={{ className: "active" }}>
            <span className="bar" />
            <span style={{ display: "flex", width: 24, height: 24, alignItems: "center", justifyContent: "center" }}>
              <Icon d={TAB_ICONS[t.key]} />
            </span>
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
      <QuickActionSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onOpenFood={() => setFoodOpen(true)}
      />
      <FoodSearchSheet open={foodOpen} onClose={() => setFoodOpen(false)} initialMeal="snacks" />
    </div>
  );
}
