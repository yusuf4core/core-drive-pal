import { createFileRoute, Link } from "@tanstack/react-router";
import "../designs/4core-styles.css";
import { FourMark, FourSplash } from "@/components/fc/Brand";
import { RouteLineSvg } from "@/components/fc/CardioRouteMap";
import { HexRing } from "@/components/fc/HexCores";
import { StreakIcon } from "@/components/fc/icons";
import { F } from "@/components/fc/ui";
import { publicWorkout, formatDistance, workoutComparison } from "@/lib/fc/share";
import { fmtInt } from "@4core/core/simple";
import { useDemo, useHydrated, userAge } from "@/lib/fc/store";
import { formatDuration, formatPace } from "@4core/core/tracking";

export const Route = createFileRoute("/w/$id")({
  head: ({ params }) => {
    const workout = publicWorkout(params.id);
    const title = `${workout.title} · 4Core`;
    const description = `See this shared 4Core workout and train with Jake. ${workout.cardio ? `${workout.cardio.distanceKm} km in ${Math.round(workout.cardio.durationSec / 60)} minutes.` : `${Math.round(workout.volumeKg).toLocaleString("en-GB")} kg moved.`}`;
    const url = `https://app.4corefuel.com/w/${encodeURIComponent(params.id)}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: PublicWorkoutPage,
});

function PublicWorkoutPage() {
  const { id } = Route.useParams();
  const hydrated = useHydrated();
  const s = useDemo();
  const localWorkout = s.workoutLog.find((item) => item.id === id);
  const workout = localWorkout ?? publicWorkout(id);
  const displayName = localWorkout ? (userAge(s.dob) < 16 ? "4Core athlete" : s.name.split(" ")[0] || "4Core athlete") : "Jake";
  if (!hydrated) return <FourSplash />;
  return (
    <div className="fourcore-design" style={{ minHeight: "100dvh", background: "#0a0a0a", color: "#ffffff", padding: "max(24px, env(safe-area-inset-top)) 16px max(32px, env(safe-area-inset-bottom))" }}>
      <main style={{ maxWidth: 480, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}><FourMark size={42} color="#9b5cff" /><span style={{ ...F.label, color: "#c4c4c4" }}>{displayName} · 4Core</span></div>
        <section style={{ background: "#151515", borderRadius: "var(--fc-radius-card)", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
          <span style={{ ...F.label, color: "#9b5cff" }}>Workout complete</span>
          <h1 style={{ ...F.title, fontSize: 38, margin: 0 }}>{workout.title}</h1>
          <div style={{ ...F.hero, fontSize: 64, color: "#9b5cff" }}>{workout.cardio ? `${formatDistance(workout.cardio.distanceKm)} km` : `${workout.durationMin} min`}</div>
          <p style={{ ...F.body, color: "#d8d8d8", margin: 0 }}>{workout.cardio ? `${formatDuration(workout.cardio.durationSec)} · ${formatPace(workout.cardio.avgPaceSecKm)} · ${workout.cardio.avgHr} bpm average` : `${fmtInt(workout.volumeKg)} kg moved · ${workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0)} sets`}</p>
          {workout.cardio && <RouteLineSvg progress={1} height={220} />}
          <p style={{ ...F.body, margin: 0 }}>{workoutComparison(workout)}</p>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: "#1f1f1f", borderRadius: "var(--fc-radius-card)", padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}><HexRing core="performance" percent={100} size={48} closed /><span style={{ fontSize: 14 }}>Performance closed</span></div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, ...F.num, fontSize: 20 }}>23<StreakIcon size={24} /></span>
          </div>
        </section>
        <div><h2 style={{ ...F.title, fontSize: 26, margin: "0 0 6px" }}>Train with {displayName} on 4Core</h2><p style={{ ...F.subDark, margin: 0 }}>Fuel, train and recover together. {displayName === "4Core athlete" ? "A" : displayName + "'s"} friend request will be waiting after you sign up.</p></div>
        <Link to="/invite/$code" params={{ code: "jake" }} className="fc-btn">Join 4Core</Link>
        <p style={{ ...F.subDark, fontSize: 13, margin: 0, textAlign: "center" }}>Demo workout. Food and body data are never shared.</p>
      </main>
    </div>
  );
}
