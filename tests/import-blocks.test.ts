// @vitest-environment happy-dom
import { expect, test } from "vitest";
import { blocksFromDocxHtml } from "@/lib/import/blocks";
import { parseQuestions } from "@/lib/import/parse";

test("Word auto-numbering and an image inside an option", () => {
  const html =
    '<ol><li>Soal satu</li></ol><ol type="A"><li>x</li><li><img src="data:image/png;base64,AA"/></li></ol><p>Jawaban : B</p>';
  const q = parseQuestions(blocksFromDocxHtml(html));
  expect(q).toHaveLength(1);
  expect(q[0]).toMatchObject({ jenis: "PG", kunci: "B", errors: [] });
  expect(q[0].options[1].html).toContain("<img");
});

test("Word hyperlinks are unwrapped so the unsanitized preview has no javascript: link", () => {
  const b = blocksFromDocxHtml('<p>1. Buka <a href="javascript:alert(1)">di <b>sini</b></a> ya</p>');
  expect(b[0].html).not.toContain("<a");
  expect(b[0].html).toContain("Buka di <b>sini</b> ya");
});

test("a table after the question paragraph stays in the question", () => {
  const html = "<p>1. Perhatikan tabel:</p><table><tr><td>a</td><td>b</td></tr></table><p>A. x</p><p>B. y</p><p>Jawaban : A</p>";
  const q = parseQuestions(blocksFromDocxHtml(html));
  expect(q).toHaveLength(1);
  expect(q[0].html).toContain("<table");
  expect(q[0].options).toHaveLength(2);
});

test("mammoth-style lowercase list (no type attr) after numbered question uses decimal", () => {
  const html = "<ol><li>Soal satu</li><li>Soal dua</li></ol>";
  const q = parseQuestions(blocksFromDocxHtml(html));
  expect(q.map((x) => x.jenis)).toEqual(["ESAI", "ESAI"]);
});

test("mammoth output (plain <ol> without type) for question + options", () => {
  const html = '<ol><li>Soal satu</li></ol><ol><li>x</li><li><img src="data:image/png;base64,AA"/></li></ol><p>Jawaban : B</p><ol><li>Soal dua</li></ol><ol><li>p</li><li>q</li></ol><p>Jawaban : A</p>';
  const q = parseQuestions(blocksFromDocxHtml(html));
  expect(q.map((x) => [x.nomor, x.jenis, x.kunci, x.options.length, x.errors.length])).toEqual([
    [1, "PG", "B", 2, 0],
    [2, "PG", "A", 2, 0],
  ]);
});
