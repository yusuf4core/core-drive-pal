import { createFileRoute, Link, Navigate, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import "../designs/4core-styles.css";
import { FourMark, FourSplash, Wordmark } from "@/components/fc/Brand";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { CelebrationModal, XpToastBar } from "@/components/fc/GameOverlays";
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
  { to: "/squad", label: "Squad", key: "squad" },
  { to: "/rewards", label: "Rewards", key: "rewards" },
  { to: "/profile", label: "Profile", key: "profile" },
] as const;

const MOBILE_LEFT = [
  { to: "/today", label: "Today", key: "today" },
  { to: "/intake", label: "Fuel", key: "intake" },
] as const;

const MOBILE_RIGHT = [
  { to: "/train", label: "Train", key: "train" },
  { to: "/squad", label: "Squad", key: "squad" },
] as const;

function AppLayout() {
  const ok = useHydrated();
  const onboarded = useDemo((state) => state.onboarded);
  const points = useDemo((state) => state.points);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickStreakMode, setQuickStreakMode] = useState(false);
  const [foodOpen, setFoodOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const checkQuick = () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("quick") === "1") {
        setQuickStreakMode(true);
        setQuickOpen(true);
      }
    };
    checkQuick();
    const handler = () => {
      setQuickStreakMode(true);
      setQuickOpen(true);
    };
    window.addEventListener("fc-open-quick", handler);
    return () => window.removeEventListener("fc-open-quick", handler);
  }, []);
  if (!ok) return <FourSplash />;
  if (!onboarded) return <Navigate to="/onboarding" />;
  return (
    <div className="fourcore-design">
      <PushBanner />
      <NotificationScheduler />
      <XpToastBar />
      <CelebrationModal />
      <aside className="fc-side" aria-label="Main">
        <div className="fc-side-wordmark"><Wordmark height={22} /></div>
        <div className="fc-side-brand"><FourMark size={30} color="#ffffff" /></div>
        <button type="button" className="fc-btn" aria-label="Quick log" onClick={() => setQuickOpen(true)}>
          <FourMark size={16} color="#ffffff" /><span className="fc-side-quick-label">Quick log</span>
        </button>
        <nav>
          {SIDE_TABS.map((tab) => (
            <Link key={tab.to} to={tab.to} className="fc-side-link" activeProps={{ className: "active" }}>
              <Icon d={TAB_ICONS[tab.key]} /><span>{tab.label}</span><FourMark size={15} color="#5802ae" className="fc-side-mark" />
            </Link>
          ))}
        </nav>
        <div className="fc-side-points" style={{ marginTop: "auto", padding: "0 14px", flexDirection: "column", gap: 4 }}>
          <span style={{ ...F.num, fontSize: 32, display: "inline-flex", alignItems: "center", gap: 8 }}><FourMark size={20} color="#5802ae" />{points}</span>
          <span style={{ ...F.label, color: "#d8d8d8" }}>Lifetime points</span>
        </div>
      </aside>
      <main className="fc-main"><Outlet /></main>
      <nav className="fc-tabbar" aria-label="Tabs">
        {MOBILE_LEFT.map((tab) => (
          <Link key={tab.to} to={tab.to} className="fc-tab" activeProps={{ className: "active" }}>
            <span className="bar" /><span style={{ display: "flex", width: 24, height: 24, alignItems: "center", justifyContent: "center" }}><Icon d={TAB_ICONS[tab.key]} /></span><span>{tab.label}</span>
          </Link>
        ))}
        <button type="button" className="fc-tab" aria-label="Quick actions" onClick={() => setQuickOpen(true)}>
          <span className="scan"><FourMark size={24} color="#ffffff" /><span className="scan-badge" aria-hidden>+</span></span><span>Log</span>
        </button>
        {MOBILE_RIGHT.map((tab) => (
          <Link key={tab.to} to={tab.to} className="fc-tab" activeProps={{ className: "active" }}>
            <span className="bar" /><span style={{ display: "flex", width: 24, height: 24, alignItems: "center", justifyContent: "center" }}><Icon d={TAB_ICONS[tab.key]} /></span><span>{tab.label}</span>
          </Link>
        ))}
      </nav>
      <QuickActionSheet
        open={quickOpen}
        streakUrgent={quickStreakMode}
        onClose={() => {
          setQuickOpen(false);
          setQuickStreakMode(false);
        }}
        onOpenFood={() => setFoodOpen(true)}
      />
      <FoodSearchSheet open={foodOpen} onClose={() => setFoodOpen(false)} initialMeal="snacks" />
    </div>
  );
}
