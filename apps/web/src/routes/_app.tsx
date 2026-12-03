import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import "../designs/4core-styles.css";
import { FourSplash, Wordmark } from "@/components/fc/Brand";
import { GroupLeaderCelebration } from "@/components/fc/GroupLeaderBadge";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { CelebrationModal, XpToastBar } from "@/components/fc/GameOverlays";
import { PlusIcon, PointsIcon } from "@/components/fc/icons";
import { Icon, TAB_ICONS, F } from "@/components/fc/ui";
import { NotificationScheduler, PushBanner } from "@/components/fc/NotificationCenter";
import { QuickActionSheet } from "@/components/fc/QuickActionSheet";
import { isUnder16, useDemo, useHydrated } from "@/lib/fc/store";
import { filterBlockedChats, totalChatUnread } from "@4core/core/chat";

import { MonthlyWrappedPrompt } from "@/components/fc/MonthlyWrapped";
import { FeedbackCheckins } from "@/components/fc/SessionFeedback";
import { StreakProtection } from "@/components/fc/StreakProtection";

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
  const chatUnread = useDemo((state) => state.messagingEnabled && !isUnder16(state.dob) ? totalChatUnread(filterBlockedChats(state.chats, state.social.blockedIds)) : 0);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const redirectingRef = useRef(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickStreakMode, setQuickStreakMode] = useState(false);
  const [foodOpen, setFoodOpen] = useState(false);

  useEffect(() => {
    if (!ok || onboarded) {
      redirectingRef.current = false;
      return;
    }
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    void navigate({ to: "/onboarding", replace: true });
  }, [ok, onboarded, navigate]);

  // Restore and persist each tab's scroll position when switching tabs.
  useEffect(() => {
    if (typeof window === "undefined" || !ok || !onboarded) return;
    const savedY = useDemo.getState().tabState[pathname]?.scrollY ?? 0;
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo({ top: savedY, behavior: "auto" });
    });
    let timer: number | undefined;
    const onScroll = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        useDemo.getState().setTabState(pathname, { scrollY: window.scrollY });
      }, 120);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      if (timer !== undefined) window.clearTimeout(timer);
      useDemo.getState().setTabState(pathname, { scrollY: window.scrollY });
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname, ok, onboarded]);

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
  if (!ok || !onboarded) return <FourSplash />;
  const mobileChatBadge = (key: string) => key === "squad" && chatUnread > 0 ? <span className="fc-tab-unread" aria-label={`${chatUnread} unread messages`}>{chatUnread > 9 ? "9+" : chatUnread}</span> : null;
  return (
    <div className="fourcore-design">
      <PushBanner />
      <NotificationScheduler /><StreakProtection /><FeedbackCheckins /><MonthlyWrappedPrompt />
      <XpToastBar />
      <CelebrationModal />
      <GroupLeaderCelebration />
      <aside className="fc-side" aria-label="Main">
        <div className="fc-side-wordmark"><Wordmark height={22} /></div>
        <div className="fc-side-brand" style={{ fontFamily: "var(--fc-font-display)", fontWeight: 900, fontSize: 22, color: "#ffffff" }}>4C</div>
        <button type="button" className="fc-btn" aria-label="Quick log" onClick={() => setQuickOpen(true)}>
          <PlusIcon size={18} color="#ffffff" /><span className="fc-side-quick-label">Log</span>
        </button>
        <nav>
          {SIDE_TABS.map((tab) => (
            <Link key={tab.to} to={tab.to} className="fc-side-link" activeProps={{ className: "active" }}>
              <Icon d={TAB_ICONS[tab.key]} /><span>{tab.label}</span>{tab.key === "squad" && chatUnread > 0 && <span className="fc-nav-unread" aria-label={`${chatUnread} unread messages`}>{chatUnread > 9 ? "9+" : chatUnread}</span>}<span className="fc-side-dot" aria-hidden="true" />
            </Link>
          ))}
        </nav>
        <div className="fc-side-points" style={{ marginTop: "auto", padding: "0 14px", flexDirection: "column", gap: 4 }}>
          <span style={{ ...F.num, fontSize: 32, display: "inline-flex", alignItems: "center", gap: 8 }}><PointsIcon size={22} color="#9b5cff" />{points}</span>
          <span style={{ ...F.label, color: "#d8d8d8" }}>Lifetime points</span>
        </div>
      </aside>
      <main className="fc-main"><Outlet /></main>
      <nav className="fc-tabbar" aria-label="Tabs">
        {MOBILE_LEFT.map((tab) => (
          <Link key={tab.to} to={tab.to} className="fc-tab" activeProps={{ className: "active" }}>
            <span className="bar" /><span style={{ position: "relative", display: "flex", width: 24, height: 24, alignItems: "center", justifyContent: "center" }}><Icon d={TAB_ICONS[tab.key]} />{mobileChatBadge(tab.key)}</span><span>{tab.label}</span>
          </Link>
        ))}
        <button type="button" className="fc-tab" aria-label="Log" onClick={() => setQuickOpen(true)}>
          <span className="scan"><PlusIcon size={26} color="#ffffff" /></span><span>Log</span>
        </button>
        {MOBILE_RIGHT.map((tab) => (
          <Link key={tab.to} to={tab.to} className="fc-tab" activeProps={{ className: "active" }}>
            <span className="bar" /><span style={{ position: "relative", display: "flex", width: 24, height: 24, alignItems: "center", justifyContent: "center" }}><Icon d={TAB_ICONS[tab.key]} />{mobileChatBadge(tab.key)}</span><span>{tab.label}</span>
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
