// FILE: src/lib/vendor-api/client-id.ts
// The buyer (client) as vendors see it: a stable, masked ID, never the client's
// name or our database id. The same value in the feed and on redirects.
import { sha256Hex } from "./keys";

export async function maskedClientId(clientId: string | null | undefined): Promise<string> {
  if (!clientId) return "CL-UNKNOWN";
  return `CL-${(await sha256Hex(`oe-client:${clientId}`)).slice(0, 10).toUpperCase()}`;
}
