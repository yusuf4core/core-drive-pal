import { createFileRoute, Link, Navigate, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import "../designs/4core-styles.css";
import { FourMark, FourSplash, Wordmark } from "@/components/fc/Brand";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { Icon, TAB_ICONS, F } from "@/components/fc/ui";
import { NotificationScheduler, PushBanner } from "@/components/fc/NotificationCenter";
import { QuickActionSheet } from "@/components/fc/QuickActionSheet";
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
  if (!ok) return <FourSplash />;
  if (!onboarded) return <Navigate to="/onboarding" />;
  return (
    <div className="fourcore-design">
      <PushBanner />
      <NotificationScheduler />
      <aside className="fc-side" aria-label="Main">
        <Wordmark height={22} style={{ alignSelf: "flex-start", marginLeft: 14 }} />
        <button
          type="button"
          className="fc-btn"
          onClick={() => setQuickOpen(true)}
          style={{ height: 48, padding: "0 16px", justifyContent: "center", width: "100%" }}
        >
          <FourMark size={16} color="#ffffff" />
          Quick log
        </button>
        <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {SIDE_TABS.map((t) => (
            <Link key={t.to} to={t.to} className="fc-side-link" activeProps={{ className: "active" }}>
              <Icon d={TAB_ICONS[t.key]} />
              {t.label}
              <FourMark size={15} color="#5802ae" className="fc-side-mark" />
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: "auto", padding: "0 14px", display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ ...F.num, fontSize: 32, display: "inline-flex", alignItems: "center", gap: 8 }}>
            <FourMark size={20} color="#5802ae" />
            {points}
          </span>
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
            <FourMark size={24} color="#ffffff" />
            <span className="scan-badge" aria-hidden>+</span>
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
