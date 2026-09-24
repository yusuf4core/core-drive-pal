import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import designHtml from "../designs/4core-body.html?raw";
import "../designs/4core-styles.css";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "4Core Fuel Companion" },
      {
        name: "description",
        content: "Track 4Core intake, training, scans, points and rewards in one companion app.",
      },
      { property: "og:title", content: "4Core Fuel Companion" },
      {
        property: "og:description",
        content: "Track 4Core intake, training, scans, points and rewards in one companion app.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const screenByLabel: Record<string, string> = {
  Today: "today",
  Intake: "intake",
  Scan: "scan",
  Train: "train",
  Rewards: "rewards",
};

function goToScreen(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function Index() {
  const designRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = designRef.current;
    if (!root) return;

    const handleClick = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest("button");
      if (!button || !root.contains(button)) return;

      const label = button.textContent?.trim() ?? "";
      const ariaLabel = button.getAttribute("aria-label") ?? "";
      const section = button.closest("section");
      const sectionId = section?.id ?? "";

      if (screenByLabel[label]) {
        goToScreen(screenByLabel[label]);
        return;
      }
      if (ariaLabel === "Profile") {
        goToScreen("profile");
        return;
      }
      if (label === "Skip") {
        goToScreen("today");
        return;
      }
      if (["Continue with Apple", "Continue with Google", "Use email instead"].includes(label)) {
        goToScreen("onboarding-1-age-check");
        return;
      }
      if (label === "Full intake →") {
        goToScreen("intake");
        return;
      }
      if (label === "All guidance →") {
        goToScreen("train");
        return;
      }
      if (label === "+ Log a can") {
        goToScreen("scan");
        return;
      }
      if (label === "Start" || label === "Skip for now") {
        goToScreen("today");
        return;
      }
      if (label === "Claim it" || (label === "Claim" && sectionId === "rewards")) {
        goToScreen("claim-1-choose-your-can-50-pts-");
        return;
      }
      if (label === "Claim reward") {
        goToScreen("claim-3-claimed");
        return;
      }
      if (label === "Done") {
        goToScreen("today");
        return;
      }
      if (label === "Close") {
        goToScreen("rewards");
        return;
      }
      if (label === "Back") {
        goToScreen("claim-1-choose-your-can-50-pts-");
        return;
      }
      if (label === "Connect") {
        button.textContent = "connected";
        button.style.color = "#56d402";
        button.style.borderColor = "#56d402";
        return;
      }
      if (ariaLabel.startsWith("The ")) {
        button.parentElement?.querySelectorAll("button").forEach((option) => {
          option.style.borderColor = option === button ? "#b68cff" : "rgba(255, 255, 255, 0.16)";
        });
        return;
      }
      if (ariaLabel === "Add one" || ariaLabel === "Remove one") {
        const row = button.parentElement;
        const value = Array.from(row?.children ?? []).find((child) => /^\d+$/.test(child.textContent?.trim() ?? "")) as HTMLElement | undefined;
        if (value) {
          const current = Number(value.textContent);
          value.textContent = String(Math.max(0, current + (ariaLabel === "Add one" ? 1 : -1)));
        }
        return;
      }
      if (label === "Continue") {
        const next: Record<string, string> = {
          "onboarding-0-welcome": "onboarding-1-age-check",
          "onboarding-1-age-check": "onboarding-2-consents",
          "onboarding-2-consents": "onboarding-3-connect-apps",
          "claim-1-choose-your-can-50-pts-": "claim-2-check-and-claim",
          "claim-founders-package-300-pts-slots-left-": "rewards",
          "claim-6-pack-builder-300-pts-founders-slots-gone-": "rewards",
        };
        if (next[sectionId]) goToScreen(next[sectionId]);
        return;
      }

      const knob = button.querySelector<HTMLElement>("span");
      if (button.hasAttribute("aria-label") && knob && button.clientWidth === 48) {
        const enabled = knob.style.left === "23px";
        knob.style.left = enabled ? "3px" : "23px";
        button.style.background = enabled ? "#4a4a4a" : "#5802ae";
        button.setAttribute("aria-pressed", String(!enabled));
      }
    };

    root.addEventListener("click", handleClick);
    return () => root.removeEventListener("click", handleClick);
  }, []);

  return (
    <main
      ref={designRef}
      className="fourcore-design"
      dangerouslySetInnerHTML={{ __html: designHtml }}
    />
  );
}