import { createFileRoute, Navigate } from "@tanstack/react-router";
import "../designs/4core-styles.css";
import { useDemo, useHydrated } from "@/lib/fc/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "4Core Fuel Companion" },
      { name: "description", content: "Track 4Core intake, training, scans, points and rewards in one companion app." },
      { property: "og:title", content: "4Core Fuel Companion" },
      { property: "og:description", content: "Track 4Core intake, training, scans, points and rewards in one companion app." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const ok = useHydrated();
  const onboarded = useDemo((s) => s.onboarded);
  if (!ok) return <div className="fourcore-design" style={{ background: "#000" }} />;
  return <Navigate to={onboarded ? "/today" : "/onboarding"} replace />;
}
