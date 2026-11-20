// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { listFormatsFromDocx, readDocx } from "@/lib/import/docx";
import { parseQuestions } from "@/lib/import/parse";

test("listFormatsFromDocx reads decimal vs letter per numbered paragraph, skipping tables", () => {
  const numbering = `<w:numbering>
    <w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>
    <w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="upperLetter"/></w:lvl></w:abstractNum>
    <w:num w:numId="5"><w:abstractNumId w:val="1"/></w:num>
    <w:num w:numId="6"><w:abstractNumId w:val="2"/></w:num></w:numbering>`;
  const p = (numId: string) => `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr></w:pPr></w:p>`;
  const doc = `<w:body>${p("5")}${p("6")}<w:p></w:p><w:tbl>${p("5")}</w:tbl>${p("6")}${p("0")}</w:body>`;
  expect(listFormatsFromDocx(doc, numbering)).toEqual([
    { marker: "number", key: "5:0" },
    { marker: "letter", key: "6:0" },
    { marker: "letter", key: "6:0" },
  ]);
});

test("real Word file with auto-numbered questions/options and an image option", async () => {
  const buf = readFileSync("tests/fixtures/auto-numbering.docx");
  const { blocks, adaRumus } = await readDocx(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  const q = parseQuestions(blocks);
  expect(adaRumus).toBe(false);
  expect(q.map((x) => [x.nomor, x.jenis, x.kunci, x.options.length, x.errors])).toEqual([
    [1, "PG", "B", 2, []],
    [2, "ESAI", null, 0, []],
  ]);
  expect(q[0].options[1].html).toContain("<img");
});
