// Keeps analytics in step with the member's consent and age (analyticsSends in core): only an adult who turned Usage
// analytics on sends anything. Signed out, or not yet known, counts as off.
import { analyticsSends, type AgeBand } from "@4core/core/account";
import { useEffect } from "react";
import { useConsents } from "@/data/consents";
import { useProfile } from "@/data/queries";
import { setAnalyticsAllowed } from "./analytics";

export function useAnalyticsConsentSync() {
  const consents = useConsents().data;
  const ageBand = (useProfile().data?.age_band ?? null) as AgeBand | null;
  const on = analyticsSends(consents, ageBand);
  useEffect(() => {
    void setAnalyticsAllowed(on);
  }, [on]);
}
