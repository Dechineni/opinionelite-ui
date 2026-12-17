// FILE: src/lib/vendor-api/client-id.ts
// The buyer (client) as vendors see it: a stable, masked ID, never the client's
// name or our database id. The same value in the feed and on redirects.
import { sha256Hex } from "./keys";

export async function maskedClientId(clientId: string | null | undefined): Promise<string> {
  if (!clientId) return "CL-UNKNOWN";
  return `CL-${(await sha256Hex(`oe-client:${clientId}`)).slice(0, 10).toUpperCase()}`;
}

/** A Project Group as vendors see it (security group): stable, masked, never our id. */
export async function maskedGroupId(groupId: string | null | undefined): Promise<string | null> {
  if (!groupId) return null;
  return `SG-${(await sha256Hex(`oe-group:${groupId}`)).slice(0, 10).toUpperCase()}`;
}
