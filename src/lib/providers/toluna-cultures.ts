// Shared by server code and the client forms (no server-only imports here).

/**
 * Extra Toluna countries (beyond the five with their own columns). Their panel
 * GUIDs live in Client.panelGuidsJson. To add a country, add it here.
 */
export const TOLUNA_EXTRA_CULTURES: Record<string, { culture: string; label: string; language: string; locale: string }> = {
  AU: { culture: "en-au", label: "EN-AU", language: "eng", locale: "ENG-AU" },
  ES: { culture: "es-es", label: "ES-ES", language: "spa", locale: "SPA-ES" },
  MX: { culture: "es-mx", label: "ES-MX", language: "spa", locale: "SPA-MX" },
  FR: { culture: "fr-fr", label: "FR-FR", language: "fra", locale: "FRA-FR" },
  DE: { culture: "de-de", label: "DE-DE", language: "deu", locale: "DEU-DE" },
};

export function parsePanelGuids(json: string | null | undefined): Record<string, string> {
  if (!json) return {};
  try {
    const o = JSON.parse(json);
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(o)) {
      const g = String(v ?? "").trim();
      if (g) out[String(k).trim().toUpperCase()] = g;
    }
    return out;
  } catch {
    return {};
  }
}

/** Serialize the extra-country panel GUIDs for saving (null when empty). */
export function serializePanelGuids(map: Record<string, string>): string | null {
  const clean = parsePanelGuids(JSON.stringify(map || {}));
  return Object.keys(clean).length ? JSON.stringify(clean) : null;
}
