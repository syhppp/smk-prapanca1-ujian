import { beforeEach, expect, test, vi } from "vitest";
import { GRACE_MS, statusEfektif, tutupSaatDibuka, whereBerjalan, whereSelesai } from "@/lib/attempt";
import type { ParsedQuestion } from "@/lib/import/parse";

// ---- in-memory database for simpanSoalChunk: a transaction rolls back when its callback throws ----
const db = vi.hoisted(() => ({ soal: [] as { examId: string; urutan: number }[], kunci: new Set<string>() }));
vi.mock("@/lib/db", () => {
  const tx = {
    rateLimit: {
      create: async ({ data }: { data: { key: string } }) => {
        if (db.kunci.has(data.key)) throw Object.assign(new Error("dup"), { code: "P2002" });
        db.kunci.add(data.key);
      },
    },
    question: {
      deleteMany: async ({ where }: { where: { examId: string } }) => void (db.soal = db.soal.filter((q) => q.examId !== where.examId)),
      aggregate: async ({ where }: { where: { examId: string } }) => ({
        _max: { urutan: Math.max(0, ...db.soal.filter((q) => q.examId === where.examId).map((q) => q.urutan)) || null },
      }),
      createMany: async ({ data }: { data: { examId: string; urutan: number }[] }) => void db.soal.push(...data),
    },
    gambar: { deleteMany: async () => {}, createMany: async () => {} },
  };
  return {
    default: {
      $transaction: async (fn: (t: typeof tx) => Promise<void>) => {
        const snap = { soal: [...db.soal], kunci: new Set(db.kunci) };
        try {
          await fn(tx);
        } catch (e) {
          Object.assign(db, snap);
          throw e;
        }
      },
      rateLimit: { findUnique: async ({ where }: { where: { key: string } }) => (db.kunci.has(where.key) ? { key: where.key } : null) },
    },
  };
});
vi.mock("@/lib/guru", () => ({ requireExamOwner: async () => ({}), examLocked: async () => false }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const esai = (n: number): ParsedQuestion[] =>
  Array.from({ length: n }, (_, i) => ({ nomor: i + 1, jenis: "ESAI", html: `<p>Soal ${i + 1}</p>`, options: [], kunci: null, errors: [] }) as ParsedQuestion);

beforeEach(() => {
  db.soal = Array.from({ length: 10 }, (_, i) => ({ examId: "e", urutan: i + 1 }));
  db.kunci = new Set();
});

test("impor tambah yang terputus lalu dilanjutkan: 10 soal lama + 5 baru = tepat 15", async () => {
  const { simpanSoalChunk } = await import("@/app/guru/ujian/[id]/soal/actions");
  const id = "impor-uji-1";
  expect((await simpanSoalChunk("e", "tambah", true, esai(3), `${id}:0`)).ok).toBe(true);
  // bagian 2 tersimpan di server, tetapi balasannya hilang di jalan; guru menekan Lanjutkan
  await simpanSoalChunk("e", "tambah", false, esai(2), `${id}:1`);
  expect((await simpanSoalChunk("e", "tambah", false, esai(2), `${id}:1`)).ok).toBe(true);
  // bahkan bagian pertama yang terkirim ulang tidak menggandakan apa pun, dan soal lama tetap ada
  await simpanSoalChunk("e", "tambah", true, esai(3), `${id}:0`);
  expect(db.soal).toHaveLength(15);
  expect(db.soal.map((q) => q.urutan)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
});

test("bagian pertama mode ganti yang terkirim ulang tidak menghapus bagian kedua", async () => {
  const { simpanSoalChunk } = await import("@/app/guru/ujian/[id]/soal/actions");
  await simpanSoalChunk("e", "ganti", true, esai(3), "impor-uji-2:0");
  await simpanSoalChunk("e", "ganti", false, esai(2), "impor-uji-2:1");
  await simpanSoalChunk("e", "ganti", true, esai(3), "impor-uji-2:0");
  expect(db.soal).toHaveLength(5);
});

test("kunci impor yang tidak sah ditolak tanpa menyentuh soal", async () => {
  const { simpanSoalChunk } = await import("@/app/guru/ujian/[id]/soal/actions");
  expect((await simpanSoalChunk("e", "ganti", true, esai(1), "x")).ok).toBe(false);
  expect(db.soal).toHaveLength(10);
});

// ---- one time rule: database filters must agree with statusEfektif ----
const cocokBerjalan = (a: { status: string; batasWaktu: Date }, now: Date) => {
  const w = whereBerjalan(now);
  return a.status === w.status && a.batasWaktu >= w.batasWaktu.gte;
};
const cocokSelesai = (a: { status: string; batasWaktu: Date }, now: Date) =>
  whereSelesai(now).OR.some((w) => a.status === w.status && (!("batasWaktu" in w) || a.batasWaktu < w.batasWaktu!.lt));

test.each([1_000, GRACE_MS, GRACE_MS + 1_000])("filter BERJALAN/SELESAI sama dengan statusEfektif %i ms setelah batas waktu", (lewat) => {
  const batasWaktu = new Date("2026-12-14T08:00:00Z");
  const now = new Date(batasWaktu.getTime() + lewat);
  const a = { status: "BERJALAN" as const, batasWaktu };
  const st = statusEfektif(a, now);
  expect(cocokBerjalan(a, now)).toBe(st === "BERJALAN");
  expect(cocokSelesai(a, now)).toBe(st === "SELESAI");
});

test("buka ujian: jam tutup = sekarang + durasi + 30 menit, bukan jadwal lama besok", () => {
  const now = Date.parse("2026-12-14T01:00:00Z");
  expect(tutupSaatDibuka(now, 60).toISOString()).toBe("2026-12-14T02:30:00.000Z");
});
