// GET /api/v1/vendor/termination-reasons
// The reason codes we use in S2S postbacks ([reason]) and eligibility answers.
export const runtime = "edge";
export const preferredRegion = "auto";

import { withVendor } from "@/lib/vendor-api/http";
import { REASONS } from "@/lib/vendor-api/reasons";

export async function GET(req: Request) {
  return withVendor(req, async () => ({
    statuses: ["COMPLETE", "TERMINATE", "OVER_QUOTA", "QUALITY_TERM", "SURVEY_CLOSE"],
    reasons: REASONS,
  }));
}
