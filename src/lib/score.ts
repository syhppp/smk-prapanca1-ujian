export type Nilai = {
  benarPG: number; jumlahPG: number; nilaiPG: number;
  benarEsai: number; jumlahEsai: number; nilaiEsai: number;
  nilaiAkhir: number; esaiBelumLengkap: boolean;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Computed from the current key every time, so a corrected key changes everyone's score. */
export function hitungNilai(input: {
  bobotPG: number;
  bobotEsai: number;
  questions: { id: string; jenis: "PG" | "ESAI"; kunci: string | null }[];
  answers: { questionId: string; pilihan: string | null; koreksi: boolean | null }[];
  diputus: boolean;
}): Nilai {
  const ans = new Map(input.answers.map((a) => [a.questionId, a]));
  const pgQ = input.questions.filter((q) => q.jenis === "PG");
  const esQ = input.questions.filter((q) => q.jenis === "ESAI");
  // an exam without one of the two parts gives the whole 100 to the other
  const bobotPG = esQ.length === 0 ? 100 : pgQ.length === 0 ? 0 : input.bobotPG;
  const bobotEsai = 100 - bobotPG;

  const benarPG = pgQ.filter((q) => q.kunci && ans.get(q.id)?.pilihan === q.kunci).length;
  const benarEsai = esQ.filter((q) => ans.get(q.id)?.koreksi === true).length;
  const esaiBelumLengkap = esQ.some((q) => (ans.get(q.id)?.koreksi ?? null) === null);
  if (input.diputus)
    return { benarPG: 0, jumlahPG: pgQ.length, nilaiPG: 0, benarEsai: 0, jumlahEsai: esQ.length, nilaiEsai: 0, nilaiAkhir: 0, esaiBelumLengkap: false };

  const nilaiPG = pgQ.length ? r2((bobotPG * benarPG) / pgQ.length) : 0;
  const nilaiEsai = esQ.length ? r2((bobotEsai * benarEsai) / esQ.length) : 0;
  return {
    benarPG, jumlahPG: pgQ.length, nilaiPG,
    benarEsai, jumlahEsai: esQ.length, nilaiEsai,
    nilaiAkhir: r2(nilaiPG + nilaiEsai), esaiBelumLengkap,
  };
}
