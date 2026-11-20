import { describe, expect, test } from "vitest";
import { blocksFromTxt } from "@/lib/import/blocks";
import { parseQuestions } from "@/lib/import/parse";

const parse = (s: string) => parseQuestions(blocksFromTxt(s));

describe("parseQuestions", () => {
  test("spec example: one PG and one esai", () => {
    const q = parse(`1. Ibu kota Indonesia adalah ...
A. Bandung
B. Jakarta
C. Surabaya
D. Medan
E. Makassar
Jawaban : B

2. Jelaskan proses fotosintesis!`);
    expect(q).toHaveLength(2);
    expect(q[0]).toMatchObject({ nomor: 1, jenis: "PG", kunci: "B", errors: [] });
    expect(q[0].options.map((o) => o.huruf)).toEqual(["A", "B", "C", "D", "E"]);
    expect(q[0].options[1].html).toContain("Jakarta");
    expect(q[1]).toMatchObject({ nomor: 2, jenis: "ESAI", kunci: null, options: [], errors: [] });
    expect(q[1].html).toContain("fotosintesis");
  });

  test("accepts jawaban:b, JAWABAN :  C, and 1) / A) styles", () => {
    const q = parse(`1) Soal satu\nA) x\nB) y\njawaban:b\n2) Soal dua\nA) x\nB) y\nC) z\nJAWABAN :  C`);
    expect(q.map((x) => x.kunci)).toEqual(["B", "C"]);
    expect(q.every((x) => x.errors.length === 0)).toBe(true);
  });

  test("multi-line question text is kept", () => {
    const q = parse(`1. Baris pertama\nbaris kedua\nA. x\nB. y\nJawaban : A`);
    expect(q[0].html).toContain("Baris pertama");
    expect(q[0].html).toContain("baris kedua");
  });

  test("numbered lines inside a question do not split it", () => {
    const q = parse(`1. Soal satu\nA. x\nB. y\nJawaban : A\n2. Jelaskan!\n3. Perhatikan pernyataan berikut:\n1) Air mendidih\n2) Es mencair\nA. 1 saja\nB. 2 saja\nJawaban : A`);
    expect(q).toHaveLength(3);
    expect(q[2]).toMatchObject({ nomor: 3, jenis: "PG", kunci: "A" });
    expect(q[2].html).toContain("Air mendidih");
    expect(q[2].html).toContain("Es mencair");
  });

  test("options without Jawaban is an error", () => {
    expect(parse(`1. Soal\nA. x\nB. y`)[0].errors).toContain("Kunci jawaban tidak ditemukan");
  });

  test("kunci not among options is an error", () => {
    expect(parse(`1. Soal\nA. x\nB. y\nC. z\nD. w\nJawaban : E`)[0].errors).toContain("Kunci E tidak ada di pilihan");
  });

  test("only one option is an error", () => {
    expect(parse(`1. Soal\nA. x\nJawaban : A`)[0].errors).toContain("Minimal 2 pilihan");
  });

  test("text before the first number is ignored", () => {
    const q = parse(`SOAL PTS MATEMATIKA\nKelas X\n1. Soal\nA. x\nB. y\nJawaban : A`);
    expect(q).toHaveLength(1);
    expect(q[0].html).not.toContain("MATEMATIKA");
  });

  test("kunci without options is an error", () => {
    expect(parse(`1. Soal\nJawaban : A`)[0].errors).toContain("Ada kunci tanpa pilihan");
  });
});
