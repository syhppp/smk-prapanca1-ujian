import mammoth from "mammoth";
import JSZip from "jszip";
import { blocksFromDocxHtml, type Block, type ListFormat } from "./blocks";

const attr = (s: string, name: string) => s.match(new RegExp(`w:${name}="([^"]*)"`))?.[1];

/**
 * Word auto-numbering: mammoth merges consecutive numbered paragraphs into one <ol> and drops the
 * format, so read each numbered paragraph's format (decimal vs letter) straight from the XML.
 * Order matches mammoth's <li> order. Paragraphs inside tables are skipped (they stay inside the table block).
 * shortcut: numbering defined only via paragraph styles is reported as "unknown"; parser falls back to context.
 */
export function listFormatsFromDocx(documentXml: string, numberingXml: string): ListFormat[] {
  const abstractOf = new Map<string, string>();
  for (const m of numberingXml.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>([\s\S]*?)<\/w:num>/g))
    abstractOf.set(m[1], attr(m[2].match(/<w:abstractNumId[^>]*>/)?.[0] ?? "", "val") ?? "");
  const fmt = new Map<string, string>(); // "abstractId:ilvl" -> numFmt
  for (const m of numberingXml.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g))
    for (const l of m[2].matchAll(/<w:lvl\b[^>]*w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g))
      fmt.set(`${m[1]}:${l[1]}`, attr(l[2].match(/<w:numFmt[^>]*>/)?.[0] ?? "", "val") ?? "");

  const body = documentXml.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, "");
  const out: ListFormat[] = [];
  for (const p of body.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)) {
    const numPr = p[0].match(/<w:numPr>([\s\S]*?)<\/w:numPr>/)?.[1];
    if (!numPr) continue;
    const numId = attr(numPr.match(/<w:numId[^>]*>/)?.[0] ?? "", "val");
    const ilvl = attr(numPr.match(/<w:ilvl[^>]*>/)?.[0] ?? "", "val") ?? "0";
    if (!numId || numId === "0") continue;
    const f = fmt.get(`${abstractOf.get(numId)}:${ilvl}`) ?? "";
    out.push({ marker: /letter/i.test(f) ? "letter" : f === "decimal" ? "number" : "unknown", key: `${numId}:${ilvl}` });
  }
  return out;
}

/** Images come out as data: URIs (mammoth default); the caller may shrink them afterwards. */
export async function readDocx(buf: ArrayBuffer): Promise<{ blocks: Block[]; adaRumus: boolean }> {
  const zip = await JSZip.loadAsync(buf);
  const documentXml = (await zip.file("word/document.xml")?.async("string")) ?? "";
  const numberingXml = (await zip.file("word/numbering.xml")?.async("string")) ?? "";
  // mammoth's browser build reads `arrayBuffer`, its Node build (used in tests) reads `buffer`
  const input = typeof Buffer === "undefined" ? { arrayBuffer: buf } : { arrayBuffer: buf, buffer: Buffer.from(buf) };
  const res = await mammoth.convertToHtml(input as { arrayBuffer: ArrayBuffer });
  return {
    blocks: blocksFromDocxHtml(res.value, listFormatsFromDocx(documentXml, numberingXml)),
    adaRumus: documentXml.includes("<m:oMath"),
  };
}
