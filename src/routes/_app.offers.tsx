import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Chip, F, PageHeader, body, card, grid } from "@/components/fc/ui";
import { pageHead } from "@/lib/fc/head";
import { formatCountdown, getTargetedOffers, offerTypeLabel, type Offer } from "@/lib/fc/offers";
import { useDemo, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/offers")({
  head: pageHead("Offers", "Member drops, double points weekends, partner perks and Foundation sessions."),
  component: Offers,
});

function Offers() {
  const s = useDemo();
  const nav = useNavigate();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const age = userAge(s.dob);
  const offers = getTargetedOffers({
    points: s.points,
    foundersClaimed: s.foundersClaimed,
    scans: s.scans,
    log: s.log,
    workoutLog: s.workoutLog,
    age,
    dob: s.dob,
    marketingConsent: s.consents.marketing,
    redeemedIds: s.redeemedOffers,
  });

  const active = offers.filter((o) => o.status === "active");
  const past = offers.filter((o) => o.status !== "active");

  const copyCode = async (offer: Offer) => {
    if (offer.code && typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(offer.code);
      } catch {
        // clipboard fallback ignored in restricted contexts
      }
    }
    setCopiedId(offer.id);
    window.setTimeout(() => setCopiedId((cur) => (cur === offer.id ? null : cur)), 2500);
  };

  const handleAction = (offer: Offer) => {
    if (offer.route) {
      void nav({ to: offer.route });
      return;
    }
    if (offer.code) {
      void copyCode(offer);
    }
    s.redeemOffer(offer.id);
  };

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader
        eyebrow="Member offers"
        title="For you"
        right={
          <Link
            to="/rewards"
            style={{
              ...F.ocr,
              border: "1px solid rgba(255,255,255,0.35)",
              color: "#ffffff",
              padding: "8px 12px",
              borderRadius: 4,
              textDecoration: "none",
            }}
          >
            Rewards ladder →
          </Link>
        }
      />
      <div style={body}>
        <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
          {!s.consents.marketing && (
            <div style={{ ...card, flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", padding: "14px 18px", background: "#ffffff" }}>
              <div style={{ fontSize: 14, color: "#4a4a4a" }}>
                Marketing pushes are off. Showing general member offers in-app.
              </div>
              <Link to="/profile" style={{ color: "#5802ae", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>
                Manage in Profile →
              </Link>
            </div>
          )}
          {age < 18 && (
            <div style={{ ...card, padding: "14px 18px", background: "#fff7ed", borderColor: "#ef6003" }}>
              <div style={{ fontSize: 14, color: "#000000" }}>
                Under-18 protection active: caffeinated product promotions are hidden.
              </div>
            </div>
          )}

          <div style={grid}>
            {active.map((offer) => (
              <div
                key={offer.id}
                style={{
                  ...card,
                  background: offer.type === "foundation" ? "#5802ae" : offer.type === "double-points" ? "#000000" : "#ffffff",
                  color: offer.type === "foundation" || offer.type === "double-points" ? "#ffffff" : "#000000",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <Chip
                    color={offer.type === "foundation" || offer.type === "double-points" ? "#ffffff" : "#5802ae"}
                    border={offer.type === "foundation" || offer.type === "double-points" ? "rgba(255,255,255,0.45)" : "#5802ae"}
                  >
                    {offerTypeLabel(offer.type).toLowerCase()}
                  </Chip>
                  <span style={{ ...F.ocr, color: offer.type === "foundation" || offer.type === "double-points" ? "#e8e8e8" : "#4a4a4a" }}>
                    {formatCountdown(offer.expiresAt, nowMs)}
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ ...F.big, fontSize: 38, lineHeight: 0.92 }}>{offer.value}</div>
                  <div style={{ fontWeight: 700, fontSize: 18, lineHeight: 1.25 }}>{offer.title}</div>
                  <div style={{ fontSize: 14, lineHeight: 1.45, color: offer.type === "foundation" || offer.type === "double-points" ? "#e8e8e8" : "#4a4a4a" }}>
                    {offer.body}
                  </div>
                </div>

                <div style={{ ...F.ocr, fontSize: 10, color: offer.type === "foundation" || offer.type === "double-points" ? "#d6c2ff" : "#5802ae" }}>
                  {offer.reason}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: "auto" }}>
                  {offer.code && (
                    <button
                      type="button"
                      onClick={() => void copyCode(offer)}
                      style={{
                        height: 44,
                        padding: "0 14px",
                        borderRadius: 8,
                        border: `1px dashed ${offer.type === "foundation" || offer.type === "double-points" ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.35)"}`,
                        background: "transparent",
                        color: "inherit",
                        fontFamily: "OCR-A, ui-monospace, monospace",
                        fontSize: 13,
                      }}
                    >
                      {copiedId === offer.id ? "COPIED" : offer.code}
                    </button>
                  )}
                  <button
                    type="button"
                    className={offer.type === "foundation" || offer.type === "double-points" ? "fc-btn-light" : "fc-btn"}
                    style={{ height: 44, padding: "0 18px", fontSize: 14 }}
                    onClick={() => handleAction(offer)}
                  >
                    {copiedId === offer.id && offer.code ? "Copied" : offer.cta}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {past.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ ...F.bebas, color: "#4a4a4a" }}>Redeemed and ended</div>
              <div style={grid}>
                {past.map((offer) => (
                  <div key={offer.id} style={{ ...card, opacity: 0.72 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <Chip color={offer.status === "redeemed" ? "#56d402" : "#4a4a4a"}>
                        {offer.status}
                      </Chip>
                      <span style={{ ...F.ocr, color: "#4a4a4a" }}>{offerTypeLabel(offer.type).toLowerCase()}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{offer.title}</div>
                    <div style={{ fontSize: 13, color: "#4a4a4a" }}>{offer.body}</div>
                    {offer.code && offer.status === "redeemed" && (
                      <div style={{ ...F.ocr, color: "#5802ae" }}>Code: {offer.code}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}