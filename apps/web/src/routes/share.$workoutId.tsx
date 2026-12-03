import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import "../designs/4core-styles.css";
import { Wordmark, FourSplash } from "@/components/fc/Brand";
import { RouteLineSvg } from "@/components/fc/CardioRouteMap";
import { BodyMuscleMap } from "@/components/fc/ExerciseFigure";
import { HexRing } from "@/components/fc/HexCores";
import { BackIcon, LinkIcon, ShareIcon, StreakIcon } from "@/components/fc/icons";
import { F } from "@/components/fc/ui";
import { exerciseById, type MuscleZone } from "@4core/core/exercises";
import { pageHead } from "@4core/core/head";
import { computeReadiness } from "@4core/core/programmes";
import { recapDisplayName } from "@/lib/fc/recap";
import { describeComparison, formatDistance, publicWorkout, renderWorkoutShareImage, shareUrl, workoutShareText, type ComparisonObject, type ShareBackground } from "@/lib/fc/share";
import { fmtInt, sessionDisplayName } from "@4core/core/simple";
import { useDemo, useHydrated, useTodayTotals, userAge } from "@/lib/fc/store";
import { buildCores } from "@4core/core/cores";
import { formatDuration, formatPace } from "@4core/core/tracking";

export const Route = createFileRoute("/share/$workoutId")({
  head: pageHead("Share workout", "Share your session, route, muscles and 4 Cores with friends."),
  component: ShareWorkout,
});

function ShareWorkout() {
  const { workoutId } = Route.useParams();
  const nav = useNavigate();
  const hydrated = useHydrated();
  const s = useDemo();
  const { total, waterMl, targets } = useTodayTotals();
  const [ratio, setRatio] = useState<1350 | 1920>(1920);
  const [index, setIndex] = useState(0);
  const [background, setBackground] = useState<ShareBackground>("brand");
  const touchStart = useRef<number | null>(null);
  const workout = s.workoutLog.find((item) => item.id === workoutId) ?? publicWorkout(workoutId);
  const comparison = describeComparison(workout);
  const firstName = recapDisplayName(s.name, userAge(s.dob)) ?? "4Core athlete";
  const readiness = computeReadiness(s.readiness);
  const cores = buildCores({
    kcal: total.kcal,
    kcalTarget: targets.kcal,
    protein: total.protein,
    proteinTarget: targets.protein,
    waterMl,
    waterTargetMl: targets.waterMl,
    canCount: 0,
    trainingDay: true,
    workoutLoggedToday: true,
    restDayLogged: false,
    sessionTime: null,
    sleepHours: s.readiness.sleepHours,
    readinessScore: readiness.score,
    simpleMode: !s.advancedStats,
  });
  const closedCount = cores.filter((core) => core.closed).length;
  const title = sessionDisplayName(workout.dayId, workout.title, !s.advancedStats);
  const link = shareUrl(workout.id);
  const shareText = workoutShareText(workout, firstName);

  if (!hydrated) return <FourSplash />;

  const makeFile = async (): Promise<File | null> => {
    const dataUrl = await renderWorkoutShareImage({ workout, firstName, cardIndex: index, background, streakDays: s.streakDays, coresClosed: closedCount, height: ratio });
    if (!dataUrl) return null;
    const blob = await (await fetch(dataUrl)).blob();
    return new File([blob], `4core-${workout.id}-${index + 1}.png`, { type: "image/png" });
  };

  const shareImage = async (destination = "More") => {
    try {
      const file = await makeFile();
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${firstName} on 4Core`, text: `${shareText} ${link}` });
        return;
      }
      if (file) {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast.success(destination === "Instagram Stories" ? "Card saved. Add it to your Instagram Story." : "Share card saved");
        return;
      }
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
    toast.error("Could not share the image. Try Copy link instead.");
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}`);
    }
  };

  const openTextShare = (kind: "WhatsApp" | "Messages" | "X") => {
    const text = encodeURIComponent(`${shareText} ${link}`);
    const href = kind === "WhatsApp" ? `https://wa.me/?text=${text}` : kind === "X" ? `https://twitter.com/intent/tweet?text=${text}` : `sms:?&body=${text}`;
    window.open(href, kind === "Messages" ? "_self" : "_blank", "noopener,noreferrer");
  };

  const cardStyle = {
    borderRadius: "var(--fc-radius-card)",
    minHeight: ratio === 1350 ? 480 : 560,
    padding: 20,
    background: background === "brand" ? "#0a0a0a" : background === "light" ? "#ffffff" : "repeating-conic-gradient(#ececec 0 25%, #ffffff 0 50%) 50% / 24px 24px",
    color: background === "brand" ? "#ffffff" : "#000000",
    display: "flex",
    flexDirection: "column" as const,
    gap: 16,
    overflow: "hidden",
  };
  const muted = background === "brand" ? "#c4c4c4" : "#4a4a4a";
  const accent = background === "brand" ? "#9b5cff" : "#5802ae";

  return (
    <div className="fourcore-design" style={{ minHeight: "100dvh", background: "var(--fc-bg)", color: "var(--fc-text)", paddingBottom: 32 }}>
      <header style={{ background: "#000000", color: "#ffffff", padding: "8px 12px", paddingTop: "max(8px, env(safe-area-inset-top))" }}>
        <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", alignItems: "center", gap: 8 }}>
          <button aria-label="Back to workout history" onClick={() => void nav({ to: "/train" })} style={{ width: 44, height: 44, border: 0, borderRadius: "var(--fc-radius-pill)", background: "transparent", color: "#ffffff" }}><BackIcon size={22} color="#ffffff" /></button>
          <div><h1 style={{ ...F.title, fontSize: 24, margin: 0 }}>Nice work.</h1><div style={{ ...F.subDark, fontSize: 13 }}>Pick a card and share it</div></div>
        </div>
      </header>
      <main className="fc-page" style={{ maxWidth: 560, margin: "0 auto", padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={cardStyle}
          onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
          onTouchEnd={(event) => {
            if (touchStart.current === null) return;
            const dx = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
            touchStart.current = null;
            if (dx < -45) setIndex((current) => Math.min(3, current + 1));
            if (dx > 45) setIndex((current) => Math.max(0, current - 1));
          }}
          aria-label={`Share card ${index + 1} of 4`}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Wordmark height={30} style={{ filter: background === "brand" ? "brightness(0) invert(1)" : "brightness(0)" }} />
            <span style={{ fontSize: 14, fontWeight: 600, color: muted }}>{firstName}</span>
          </div>
          {index === 0 && (
            <>
              <span style={{ ...F.label, color: accent }}>Workout complete</span>
              <h2 style={{ ...F.title, fontSize: 34, margin: 0 }}>{title}</h2>
              <div style={{ ...F.hero, fontSize: 64, color: accent }}>{workout.cardio ? `${formatDistance(workout.cardio.distanceKm)} km` : `${workout.durationMin} min`}</div>
              <p style={{ fontSize: 18, lineHeight: 1.5, margin: 0 }}>{workout.cardio ? `${formatDuration(workout.cardio.durationSec)} · ${formatPace(workout.cardio.avgPaceSecKm)}` : `${fmtInt(workout.volumeKg)} kg moved · ${workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0)} sets`}</p>
            </>
          )}
          {index === 1 && (
            <>
              <span style={{ ...F.label, color: accent }}>{workout.cardio ? "Your route" : "Muscles worked"}</span>
              <h2 style={{ ...F.title, fontSize: 30, margin: 0 }}>{workout.cardio ? "Every kilometre counts." : title}</h2>
              {workout.cardio ? <RouteLineSvg progress={1} height={230} /> : <BodyMuscleMap primary={primaryMuscles(workout.exercises.map((exercise) => exercise.exerciseId))} secondary={secondaryMuscles(workout.exercises.map((exercise) => exercise.exerciseId))} />}
            </>
          )}
          {index === 2 && (
            <>
              <span style={{ ...F.label, color: accent }}>Perspective</span>
              <ComparisonIllustration object={comparison.object} accent={accent} />
              <h2 style={{ ...F.title, fontSize: 30, margin: 0, lineHeight: 1.2 }}>{comparison.text}</h2>
            </>
          )}
          {index === 3 && (
            <>
              <span style={{ ...F.label, color: accent }}>4 Cores</span>
              <div style={{ display: "grid", gridTemplateColumns: ratio === 1350 ? "repeat(2,minmax(0,1fr))" : "repeat(4,minmax(0,1fr))", gap: 8 }}>
                {cores.map((core) => <div key={core.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}><HexRing core={core.id} percent={core.value} size={58} closed={core.closed} /><span style={{ fontSize: 13, fontWeight: 600 }}>{core.name}</span></div>)}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ ...F.hero, fontSize: 58 }}>{s.streakDays}</span><StreakIcon size={42} /></div>
              <p style={{ fontSize: 18, margin: 0 }}>{closedCount} of 4 closed today.</p>
            </>
          )}
          <span style={{ marginTop: "auto", fontSize: 13, color: muted }}>Fuel, train and recover.</span>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 8 }} aria-label="Choose share card">
          {[0, 1, 2, 3].map((cardIndex) => <button key={cardIndex} aria-label={`Show card ${cardIndex + 1}`} aria-pressed={index === cardIndex} onClick={() => setIndex(cardIndex)} style={{ width: 44, height: 44, minHeight: 44, border: 0, background: "transparent", padding: 16 }}><span style={{ display: "block", width: 8, height: 8, borderRadius: "var(--fc-radius-pill)", background: index === cardIndex ? "var(--fc-accent-text)" : "var(--fc-border-strong)" }} /></button>)}
        </div>

        <div className="fc-seg-track" role="radiogroup" aria-label="Image ratio"><button className="fc-seg-btn" aria-checked={ratio === 1920} role="radio" onClick={() => setRatio(1920)}>Story 9:16</button><button className="fc-seg-btn" aria-checked={ratio === 1350} role="radio" onClick={() => setRatio(1350)}>Post 4:5</button></div>
        <div className="fc-seg-track" role="radiogroup" aria-label="Card background">
          {(["brand", "light", "transparent"] as const).map((mode) => <button key={mode} role="radio" aria-checked={background === mode} className="fc-seg-btn" onClick={() => setBackground(mode)}>{mode === "brand" ? "Brand" : mode === "light" ? "Light" : "Sticker"}</button>)}
        </div>

        <section style={{ background: "var(--fc-surface)", borderRadius: "var(--fc-radius-card)", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ ...F.title, fontSize: 20, margin: 0 }}>Share</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8 }}>
            <button className="fc-btn" onClick={() => void shareImage("Instagram Stories")}>Instagram Stories</button>
            <button className="fc-btn-secondary" onClick={() => openTextShare("WhatsApp")}>WhatsApp</button>
            <button className="fc-btn-secondary" onClick={() => openTextShare("Messages")}>Messages</button>
            <button className="fc-btn-secondary" onClick={() => openTextShare("X")}>X</button>
            <button className="fc-btn-secondary" onClick={() => void shareImage()}><ShareIcon size={18} />More</button>
            <button className="fc-btn-secondary" onClick={() => void copy(link, "Link")}><LinkIcon size={18} />Copy link</button>
          </div>
          <button className="fc-btn-secondary" onClick={() => void copy(`${shareText} ${link}`, "Text")}>Copy text</button>
        </section>
      </main>
    </div>
  );
}

function primaryMuscles(ids: string[]): MuscleZone[] {
  return Array.from(new Set(ids.flatMap((id) => exerciseById(id)?.primaryMuscles ?? [])));
}

function secondaryMuscles(ids: string[]): MuscleZone[] {
  return Array.from(new Set(ids.flatMap((id) => exerciseById(id)?.secondaryMuscles ?? [])));
}

// One illustration per comparison object, keyed by the object describeComparison picked for the text.
// The Record type makes a missing illustration a type error.
const COMPARISON_ILLUSTRATIONS: Record<ComparisonObject, (accent: string) => ReactNode> = {
  "football-pitch": (accent: string) => (
    <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Football pitch illustration">
      <rect x="30" y="15" width="260" height="120" rx="6" fill="none" stroke={accent} strokeWidth="4" />
      <line x1="160" y1="15" x2="160" y2="135" stroke={accent} strokeWidth="3" />
      <circle cx="160" cy="75" r="22" fill="none" stroke={accent} strokeWidth="3" />
      <rect x="30" y="45" width="38" height="60" fill="none" stroke={accent} strokeWidth="3" />
      <rect x="252" y="45" width="38" height="60" fill="none" stroke={accent} strokeWidth="3" />
    </svg>
  ),
  "double-decker-bus": (accent: string) => (
    <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Double-decker bus illustration">
      <rect x="36" y="14" width="248" height="108" rx="18" fill={accent} />
      <rect x="54" y="28" width="46" height="30" rx="4" fill="#ffffff" /><rect x="108" y="28" width="46" height="30" rx="4" fill="#ffffff" /><rect x="162" y="28" width="46" height="30" rx="4" fill="#ffffff" /><rect x="216" y="28" width="46" height="30" rx="4" fill="#ffffff" />
      <rect x="54" y="68" width="92" height="30" rx="4" fill="#ffffff" /><rect x="154" y="68" width="108" height="30" rx="4" fill="#ffffff" />
      <circle cx="88" cy="124" r="17" fill="#4a4a4a" /><circle cx="232" cy="124" r="17" fill="#4a4a4a" />
    </svg>
  ),
  motorbike: (accent: string) => (
    <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Motorbike illustration">
      <circle cx="82" cy="104" r="30" fill="none" stroke="#4a4a4a" strokeWidth="12" />
      <circle cx="238" cy="104" r="30" fill="none" stroke="#4a4a4a" strokeWidth="12" />
      <path d="M82 104 L132 66 H196 L238 104" fill="none" stroke={accent} strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M126 70 C130 50 150 44 176 46 L196 66 Z" fill={accent} />
      <path d="M104 62 H150" stroke={accent} strokeWidth="12" strokeLinecap="round" />
      <path d="M196 66 L214 30 H236" fill="none" stroke={accent} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="140" y="78" width="40" height="22" rx="4" fill={accent} opacity="0.7" />
    </svg>
  ),
  "grand-piano": (accent: string) => (
    <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Grand piano illustration">
      <path d="M40 40 H190 C250 40 290 60 290 88 C290 104 270 110 250 110 H40 Z" fill={accent} />
      <rect x="40" y="40" width="120" height="18" fill="#ffffff" />
      {Array.from({ length: 10 }, (_, i) => <rect key={i} x={44 + i * 11.5} y="40" width="6" height="11" fill="#171421" />)}
      <rect x="54" y="110" width="12" height="32" rx="3" fill={accent} />
      <rect x="150" y="110" width="12" height="32" rx="3" fill={accent} />
      <rect x="250" y="108" width="12" height="34" rx="3" fill={accent} />
      <path d="M150 40 L268 8 L282 64 C276 52 250 40 190 40 Z" fill={accent} opacity="0.55" />
    </svg>
  ),
  "small-car": (accent: string) => (
    <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Small car illustration">
      <path d="M50 100 V78 C50 70 56 66 64 66 H92 L122 34 H206 L240 66 H262 C270 66 276 72 276 80 V100 Z" fill={accent} />
      <path d="M130 44 H162 V66 H108 Z" fill="#ffffff" />
      <path d="M172 44 H200 L222 66 H172 Z" fill="#ffffff" />
      <rect x="262" y="76" width="14" height="8" rx="2" fill="#ffffff" />
      <circle cx="100" cy="104" r="20" fill="#4a4a4a" /><circle cx="100" cy="104" r="8" fill="#ffffff" />
      <circle cx="226" cy="104" r="20" fill="#4a4a4a" /><circle cx="226" cy="104" r="8" fill="#ffffff" />
    </svg>
  ),
  "adult-elephant": (accent: string) => (
    <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Adult elephant illustration">
      <ellipse cx="150" cy="72" rx="92" ry="50" fill={accent} />
      <rect x="82" y="96" width="26" height="44" rx="8" fill={accent} /><rect x="120" y="100" width="26" height="40" rx="8" fill={accent} />
      <rect x="166" y="100" width="26" height="40" rx="8" fill={accent} /><rect x="204" y="96" width="26" height="44" rx="8" fill={accent} />
      <circle cx="236" cy="58" r="36" fill={accent} />
      <path d="M262 74 C286 92 286 118 272 134" fill="none" stroke={accent} strokeWidth="16" strokeLinecap="round" />
      <ellipse cx="222" cy="56" rx="18" ry="26" fill="#ffffff" opacity="0.35" />
      <circle cx="250" cy="48" r="4" fill="#ffffff" />
      <path d="M60 64 L46 84" stroke={accent} strokeWidth="6" strokeLinecap="round" />
    </svg>
  ),
};

function ComparisonIllustration({ object, accent }: { object: ComparisonObject; accent: string }) {
  return <>{COMPARISON_ILLUSTRATIONS[object](accent)}</>;
}
