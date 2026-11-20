import { expect, test } from "vitest";
import { hitungNilai } from "@/lib/score";

const pg = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, jenis: "PG" as const, kunci: "A" }));
const es = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, jenis: "ESAI" as const, kunci: null }));

test("30 PG (24 benar) + 5 esai (3 benar) at 70/30", () => {
  const questions = [...pg(30), ...es(5)];
  const answers = [
    ...pg(30).map((q, i) => ({ questionId: q.id, pilihan: i < 24 ? "A" : "B", koreksi: null })),
    ...es(5).map((q, i) => ({ questionId: q.id, pilihan: null, koreksi: i < 3 })),
  ];
  expect(hitungNilai({ bobotPG: 70, bobotEsai: 30, questions, answers, diputus: false })).toEqual({
    benarPG: 24, jumlahPG: 30, nilaiPG: 56, benarEsai: 3, jumlahEsai: 5, nilaiEsai: 18, nilaiAkhir: 74, esaiBelumLengkap: false,
  });
});

test("PG only: PG weight becomes 100", () => {
  const answers = pg(25).map((q, i) => ({ questionId: q.id, pilihan: i < 20 ? "A" : "C", koreksi: null }));
  const r = hitungNilai({ bobotPG: 70, bobotEsai: 30, questions: pg(25), answers, diputus: false });
  expect([r.nilaiPG, r.nilaiEsai, r.nilaiAkhir]).toEqual([80, 0, 80]);
});

test("unanswered PG counts as wrong; rounding to 2 decimals", () => {
  const r = hitungNilai({ bobotPG: 70, bobotEsai: 30, questions: [...pg(3), ...es(1)], answers: [{ questionId: "p0", pilihan: "A", koreksi: null }], diputus: false });
  expect(r.benarPG).toBe(1);
  expect(r.nilaiPG).toBe(23.33);
});

test("diputus gives all zero", () => {
  const answers = pg(2).map((q) => ({ questionId: q.id, pilihan: "A", koreksi: null }));
  expect(hitungNilai({ bobotPG: 70, bobotEsai: 30, questions: pg(2), answers, diputus: true }).nilaiAkhir).toBe(0);
});

test("ungraded esai counts wrong and is flagged", () => {
  const r = hitungNilai({ bobotPG: 70, bobotEsai: 30, questions: es(2), answers: [{ questionId: "e0", pilihan: null, koreksi: true }], diputus: false });
  expect(r.esaiBelumLengkap).toBe(true);
  expect(r.nilaiEsai).toBe(50); // esai only → weight 100
});

test("changing the PG key changes the score (scores are computed, not stored)", () => {
  const answers = [{ questionId: "p0", pilihan: "B", koreksi: null }];
  const before = hitungNilai({ bobotPG: 100, bobotEsai: 0, questions: [{ id: "p0", jenis: "PG", kunci: "A" }], answers, diputus: false });
  const after = hitungNilai({ bobotPG: 100, bobotEsai: 0, questions: [{ id: "p0", jenis: "PG", kunci: "B" }], answers, diputus: false });
  expect([before.benarPG, after.benarPG]).toEqual([0, 1]);
});
