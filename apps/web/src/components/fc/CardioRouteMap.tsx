import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Polyline as LeafletPolyline } from "leaflet";
import "leaflet/dist/leaflet.css";
import { HYDE_PARK_ROUTE, routeSlice } from "@4core/core/tracking";

export function RouteLineSvg({ progress = 1, height = 220 }: { progress?: number; height?: number }) {
  const points = routeSlice(progress);
  const project = (point: [number, number]) => {
    const x = 24 + ((point[1] + 0.177) / 0.02) * 312;
    const y = 196 - ((point[0] - 51.5018) / 0.007) * 172;
    return `${Math.round(x)},${Math.round(y)}`;
  };
  return (
    <svg viewBox="0 0 360 220" width="100%" height={height} role="img" aria-label="Simulated route around Hyde Park, London" style={{ display: "block", background: "var(--fc-surface-2)", borderRadius: "var(--fc-radius-inner)" }}>
      <path d="M0 52C80 22 130 80 218 50s108-22 142-8M0 176c80-36 136 18 224-12s94-24 136-4" stroke="var(--fc-border)" strokeWidth="12" fill="none" />
      <polyline points={HYDE_PARK_ROUTE.map(project).join(" ")} fill="none" stroke="var(--fc-border-strong)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={points.map(project).join(" ")} fill="none" stroke="var(--fc-accent-text)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={project(points[points.length - 1] ?? HYDE_PARK_ROUTE[0]!).split(",")[0]} cy={project(points[points.length - 1] ?? HYDE_PARK_ROUTE[0]!).split(",")[1]} r="8" fill="var(--fc-accent-text)" stroke="var(--fc-surface)" strokeWidth="4" />
      <text x="18" y="208" fill="var(--fc-text-muted)" fontSize="13" fontFamily="Geist, sans-serif">Hyde Park · demo route</text>
    </svg>
  );
}

export function CardioRouteMap({ progress }: { progress: number }) {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const lineRef = useRef<LeafletPolyline | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (import.meta.env.SSR || typeof window === "undefined") return;
    let mounted = true;
    let cleanupMap: LeafletMap | null = null;
    void import("leaflet").then((L) => {
      if (!mounted || !elementRef.current) return;
      const map = L.map(elementRef.current, {
        zoomControl: false,
        attributionControl: true,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        touchZoom: false,
        boxZoom: false,
        keyboard: false,
      }).setView([51.5052, -0.167], 14);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap contributors",
      }).addTo(map);
      L.polyline(HYDE_PARK_ROUTE, { color: "#c4c4c4", weight: 4, opacity: 0.7 }).addTo(map);
      lineRef.current = L.polyline(routeSlice(progress), { color: "#5802ae", weight: 6, opacity: 1 }).addTo(map);
      mapRef.current = map;
      cleanupMap = map;
      setReady(true);
      window.setTimeout(() => map.invalidateSize(), 50);
    }).catch(() => setReady(false));
    return () => {
      mounted = false;
      cleanupMap?.remove();
      mapRef.current = null;
      lineRef.current = null;
    };
  }, []);

  useEffect(() => {
    lineRef.current?.setLatLngs(routeSlice(progress));
  }, [progress]);

  return (
    <div style={{ position: "relative", height: 240, borderRadius: "var(--fc-radius-inner)", overflow: "hidden", background: "var(--fc-surface-2)" }} aria-label="Outdoor route map">
      {!ready && <RouteLineSvg progress={progress} height={240} />}
      <div ref={elementRef} style={{ position: "absolute", inset: 0, opacity: ready ? 1 : 0, transition: "opacity 200ms" }} />
    </div>
  );
}
