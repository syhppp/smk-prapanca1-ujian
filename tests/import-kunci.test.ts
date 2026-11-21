// @vitest-environment happy-dom
import { expect, test } from "vitest";
import { blocksFromDocxHtml } from "@/lib/import/blocks";
import { parseQuestions } from "@/lib/import/parse";

const opts = "<p>A. x</p><p>B. y</p><p>C. z</p>";
const run = (key: string) => parseQuestions(blocksFromDocxHtml(`<p>1. Soal satu</p>${opts}${key}<p>2. Soal dua</p><p>A. p</p><p>B. q</p><p>Jawaban : A</p>`));

test.each([
  ["huruf saja", "<p>JAWABAN : B</p>"],
  ["huruf tebal", "<p><strong>JAWABAN : B</strong></p>"],
  ["sebagian tebal", "<p><strong>JAWABAN</strong> : <strong>B</strong></p>"],
  ["titik dua lebar", "<p>JAWABAN ： B</p>"],
  ["nbsp", "<p>JAWABAN&nbsp;:&nbsp;B</p>"],
  ["tanpa spasi", "<p>JAWABAN:B</p>"],
  ["jawaban lengkap", "<p>JAWABAN : B. melakukan aktivitas sehari-hari tanpa kelelahan berlebihan</p>"],
  ["kunci jawaban", "<p>Kunci Jawaban : B</p>"],
  ["dalam daftar bernomor", "<ol><li>JAWABAN : B</li></ol>"],
  ["dalam daftar huruf", '<ol type="A"><li>JAWABAN : B</li></ol>'],
])("kunci B diterima: %s", (_n, key) => {
  const q = run(key);
  expect(q.map((x) => [x.nomor, x.kunci, x.errors.length])).toEqual([[1, "B", 0], [2, "A", 0]]);
});

test("soal, pilihan, dan kunci dalam satu paragraf dipisah baris baru (Shift+Enter)", () => {
  const html = "<p>1. Soal satu …<br />A. x<br />B. y<br />C. z<br />JAWABAN : B</p><p>2. Soal dua<br />A. p<br />B. q<br />JAWABAN : A</p>";
  const q = parseQuestions(blocksFromDocxHtml(html));
  expect(q.map((x) => [x.nomor, x.jenis, x.kunci, x.options.length, x.errors.length])).toEqual([
    [1, "PG", "B", 3, 0],
    [2, "PG", "A", 2, 0],
  ]);
});
