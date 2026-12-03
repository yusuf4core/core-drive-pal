import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { CARDIO_ACTIVITIES, cardioEntryId, type CardioActivity } from "@4core/core/cardio-entry";
import { F, SegmentedControl, Sheet } from "./ui";

export function StartCardioSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const [activity, setActivity] = useState<CardioActivity>("Run");
  const [setting, setSetting] = useState("outdoor");
  return <Sheet open={open} onClose={onClose} title="Start cardio">
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {CARDIO_ACTIVITIES.map((item) => <Button key={item} variant="outline" className="fc-btn-secondary" aria-pressed={activity === item} onClick={() => setActivity(item)} style={{ minHeight: 48, background: activity === item ? "var(--fc-accent-soft)" : "var(--fc-surface)", color: "var(--fc-text)", borderColor: activity === item ? "var(--fc-accent-text)" : "var(--fc-border)" }}>{item}</Button>)}
      </div>
      <SegmentedControl ariaLabel="Cardio setting" value={setting} onChange={setSetting} options={[{ id: "indoor", label: "Indoor" }, { id: "outdoor", label: "Outdoor" }]} />
      <p style={F.sub}>Simulated Apple Health data</p>
      <Button className="fc-btn" onClick={() => { onClose(); void nav({ to: "/cardio/$dayId", params: { dayId: cardioEntryId(activity, setting === "outdoor") } }); }}>Continue</Button>
    </div>
  </Sheet>;
}