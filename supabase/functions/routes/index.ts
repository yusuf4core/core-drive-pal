// Route suggestions: loops of about a chosen distance from OpenStreetMap paths near the member. Signed-in members
// only. See handler.ts for the order of checks and what is (and is never) kept, and packages/core/src/route-suggest.ts
// for the rules. OVERPASS_URL names the map endpoint; without it every request is answered "unavailable".
import { adminClient } from "../_shared/http.ts";
import { ROUTE_DAILY_CAP, ROUTE_USES_PER_MINUTE } from "../../../packages/core/src/route-suggest.ts";
import { handleRoutes, type Claim } from "./handler.ts";

Deno.serve((req) => {
  const admin = adminClient();
  return handleRoutes(req, {
    userId: async (token) => {
      const { data, error } = await admin.auth.getUser(token);
      return error || !data.user ? null : data.user.id;
    },
    claim: async (userId) => {
      const { data, error } = await admin.rpc("claim_route_use", { p_user: userId, p_cap: ROUTE_DAILY_CAP, p_per_minute: ROUTE_USES_PER_MINUTE });
      if (error) throw new Error(error.message);
      return data as Claim;
    },
    giveBack: async (useId) => {
      await admin.from("route_uses").delete().eq("id", useId);
    },
    overpassUrl: Deno.env.get("OVERPASS_URL") || null,
  });
});
