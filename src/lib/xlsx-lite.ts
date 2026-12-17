// FILE: src/lib/xlsx-lite.ts
// Minimal .xlsx reader for the browser (no library): returns the first sheet as
// rows of text cells. Uses the built-in DecompressionStream to unzip.
// Handles shared strings, inline strings, numbers and booleans; ignores styles.

type ZipEntry = { name: string; method: number; compSize: number; offset: number };

function u16(b: Uint8Array, o: number) { return b[o] | (b[o + 1] << 8); }
function u32(b: Uint8Array, o: number) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

function zipEntries(b: Uint8Array): ZipEntry[] {
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Not an .xlsx file (zip directory not found)");
  const count = u16(b, eocd + 10);
  let p = u32(b, eocd + 16);
  const out: ZipEntry[] = [];
  const dec = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (u32(b, p) !== 0x02014b50) break;
    const method = u16(b, p + 10);
    const compSize = u32(b, p + 20);
    const nameLen = u16(b, p + 28), extraLen = u16(b, p + 30), commentLen = u16(b, p + 32);
    const offset = u32(b, p + 42);
    out.push({ name: dec.decode(b.subarray(p + 46, p + 46 + nameLen)), method, compSize, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function readEntry(b: Uint8Array, e: ZipEntry): Promise<string> {
  const nameLen = u16(b, e.offset + 26), extraLen = u16(b, e.offset + 28);
  const start = e.offset + 30 + nameLen + extraLen;
  const data = b.slice(start, start + e.compSize);
  if (e.method === 0) return new TextDecoder().decode(data);
  if (e.method !== 8) throw new Error("Unsupported compression in .xlsx");
  const ds = new (globalThis as any).DecompressionStream("deflate-raw");
  const stream = new Blob([data]).stream().pipeThrough(ds);
  return await new Response(stream).text();
}

function unescapeXml(s: string) {
  return s
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

function textOf(xml: string): string {
  // all <t>…</t> pieces of a string item (rich text has several)
  let out = "";
  const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out += m[1] ? unescapeXml(m[1]) : "";
  return out;
}

function colIndex(ref: string): number {
  const letters = (ref.match(/^[A-Z]+/i)?.[0] || "A").toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** First worksheet of an .xlsx file as rows of text. */
export async function readXlsxFirstSheet(file: ArrayBuffer): Promise<string[][]> {
  const b = new Uint8Array(file);
  const entries = zipEntries(b);
  const get = (n: string) => entries.find((e) => e.name.toLowerCase() === n.toLowerCase());

  // first sheet in workbook order
  let sheetPath = "xl/worksheets/sheet1.xml";
  const wb = get("xl/workbook.xml");
  const rels = get("xl/_rels/workbook.xml.rels");
  if (wb && rels) {
    const wbXml = await readEntry(b, wb);
    const rid = wbXml.match(/<sheet\b[^>]*\br:id="([^"]+)"/)?.[1] || wbXml.match(/<sheet\b[^>]*\bid="([^"]+)"/)?.[1];
    const relsXml = await readEntry(b, rels);
    const target = rid ? relsXml.match(new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`))?.[1]
      || relsXml.match(new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`))?.[1] : null;
    if (target) sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  }
  const sheet = get(sheetPath) || entries.find((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.name));
  if (!sheet) throw new Error("No worksheet found in the .xlsx file");

  const shared: string[] = [];
  const ss = get("xl/sharedStrings.xml");
  if (ss) {
    const xml = await readEntry(b, ss);
    const re = /<si>([\s\S]*?)<\/si>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml))) shared.push(textOf(m[1]));
  }

  const xml = await readEntry(b, sheet);
  const rows: string[][] = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(xml))) {
    const cells: string[] = [];
    const cRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cRe.exec(rm[1]))) {
      const attrs = cm[1] || "";
      const inner = cm[2] || "";
      const ref = attrs.match(/\br="([A-Z]+)\d+"/i)?.[1] || "";
      const type = attrs.match(/\bt="([^"]+)"/)?.[1] || "";
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let val = "";
      if (type === "s" && v != null) val = shared[Number(v)] ?? "";
      else if (type === "inlineStr") val = textOf(inner);
      else if (type === "b") val = v === "1" ? "TRUE" : "FALSE";
      else if (v != null) val = unescapeXml(v);
      const idx = ref ? colIndex(ref) : cells.length;
      while (cells.length < idx) cells.push("");
      cells[idx] = val.trim();
    }
    rows.push(cells);
  }
  return rows;
}
