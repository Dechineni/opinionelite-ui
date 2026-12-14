// FILE: src/lib/prescreen-options.ts
// Bulk writes for prescreen options: one SQL statement per batch instead of one
// database round trip per option (the old loops took 10-20 s on big lists such
// as DMA). No transactions (Neon HTTP driver), so each statement stands alone.

export type OptionRow = {
  label: string;
  value: string;
  sortOrder: number;
  enabled: boolean;
  validate: boolean;
  quota: number;
};

type Db = {
  $executeRaw: (q: TemplateStringsArray, ...v: any[]) => Promise<number>;
  prescreenOption: { findMany: (a: any) => Promise<any[]> };
};

const CHUNK = 500;

export function newOptionId(): string {
  const r = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, "");
  return `c${r.slice(0, 24)}`;
}

export function optKey(label: unknown, value: unknown): string {
  const l = String(label ?? "").trim().toLowerCase();
  const v = String(value ?? "").trim().toLowerCase();
  return v || l;
}

const int = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : d);

/** Normalise whatever the UI sent (strings or objects) into option rows. */
export function toOptionRows(raw: any[], existing?: Map<string, any>): OptionRow[] {
  return raw.map((o, i) => {
    const label = String(o?.label ?? o);
    const value = String(o?.value ?? o?.label ?? o);
    const ex = existing?.get(optKey(label, value));
    return {
      label,
      value,
      sortOrder: o?.sortOrder !== undefined && o?.sortOrder !== null ? int(o.sortOrder, i) : i,
      enabled: o?.enabled !== undefined ? Boolean(o.enabled) : Boolean(ex?.enabled ?? false),
      validate: o?.validate !== undefined ? Boolean(o.validate) : Boolean(ex?.validate ?? false),
      quota: o?.quota !== undefined ? int(o.quota, 0) : int(ex?.quota, 0),
    };
  });
}

/** Insert many options with one statement per 500 rows. */
export async function insertOptions(db: Db, questionId: string, rows: OptionRow[]): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK);
    if (!part.length) continue;
    await db.$executeRaw`
      INSERT INTO "PrescreenOption" ("id","questionId","label","value","sortOrder","enabled","validate","quota")
      SELECT u.id, ${questionId}, u.label, u.value, u.sort, u.enabled, u.validate, u.quota
      FROM unnest(${part.map(() => newOptionId())}::text[], ${part.map((r) => r.label)}::text[],
                  ${part.map((r) => r.value)}::text[], ${part.map((r) => r.sortOrder)}::int[],
                  ${part.map((r) => r.enabled)}::boolean[], ${part.map((r) => r.validate)}::boolean[],
                  ${part.map((r) => r.quota)}::int[])
        AS u(id, label, value, sort, enabled, validate, quota)`;
  }
}

/** Update many existing options (by id) with one statement per 500 rows. */
export async function updateOptions(db: Db, questionId: string, rows: (OptionRow & { id: string })[]): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK);
    if (!part.length) continue;
    await db.$executeRaw`
      UPDATE "PrescreenOption" o
      SET "label" = u.label, "value" = u.value, "sortOrder" = u.sort,
          "enabled" = u.enabled, "validate" = u.validate, "quota" = u.quota
      FROM unnest(${part.map((r) => r.id)}::text[], ${part.map((r) => r.label)}::text[],
                  ${part.map((r) => r.value)}::text[], ${part.map((r) => r.sortOrder)}::int[],
                  ${part.map((r) => r.enabled)}::boolean[], ${part.map((r) => r.validate)}::boolean[],
                  ${part.map((r) => r.quota)}::int[])
        AS u(id, label, value, sort, enabled, validate, quota)
      WHERE o."id" = u.id AND o."questionId" = ${questionId}`;
  }
}

/**
 * Make a question's options match `wanted`: options with the same label/value
 * keep their id and are updated, new ones are inserted, missing ones deleted.
 * About 3 statements whatever the list size.
 */
export async function syncOptions(db: Db, questionId: string, rawWanted: any[]): Promise<void> {
  const existing = await db.prescreenOption.findMany({
    where: { questionId },
    select: { id: true, label: true, value: true, enabled: true, validate: true, quota: true },
  });
  const pool = new Map<string, any[]>();
  for (const ex of existing) {
    const k = optKey(ex.label, ex.value);
    if (!pool.has(k)) pool.set(k, []);
    pool.get(k)!.push(ex);
  }
  const firstOf = new Map<string, any>();
  for (const [k, list] of pool) firstOf.set(k, list[0]);
  const wanted = toOptionRows(rawWanted, firstOf);

  const updates: (OptionRow & { id: string })[] = [];
  const inserts: OptionRow[] = [];
  for (const row of wanted) {
    const ex = pool.get(optKey(row.label, row.value))?.shift();
    if (ex) updates.push({ ...row, id: ex.id });
    else inserts.push(row);
  }
  const keep = new Set(updates.map((u) => u.id));
  const remove = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);

  if (remove.length) {
    await db.$executeRaw`DELETE FROM "PrescreenOption" WHERE "questionId" = ${questionId} AND "id" = ANY(${remove}::text[])`;
  }
  await updateOptions(db, questionId, updates);
  await insertOptions(db, questionId, inserts);
}

/** Patch options by id; fields left out keep their current values. */
export async function patchOptions(db: Db, questionId: string, patches: any[]): Promise<void> {
  const existing = await db.prescreenOption.findMany({
    where: { questionId },
    select: { id: true, label: true, value: true, sortOrder: true, enabled: true, validate: true, quota: true },
  });
  const byId = new Map(existing.map((e: any) => [e.id, e]));
  const rows: (OptionRow & { id: string })[] = [];
  for (const p of patches) {
    const ex = byId.get(String(p?.optionId));
    if (!ex) continue;
    rows.push({
      id: ex.id,
      label: p.label !== undefined ? String(p.label) : ex.label,
      value: p.value !== undefined ? String(p.value) : ex.value,
      sortOrder: p.sortOrder !== undefined ? int(p.sortOrder, ex.sortOrder) : ex.sortOrder,
      enabled: p.enabled !== undefined ? Boolean(p.enabled) : ex.enabled,
      validate: p.validate !== undefined ? Boolean(p.validate) : ex.validate,
      quota: p.quota !== undefined ? int(p.quota, 0) : ex.quota,
    });
  }
  await updateOptions(db, questionId, rows);
}
