import { beforeEach, expect, test, vi } from "vitest";
import { GRACE_MS, statusEfektif, tutupSaatDibuka, whereBerjalan, whereSelesai } from "@/lib/attempt";
import type { ParsedQuestion } from "@/lib/import/parse";

// ---- in-memory database for the import actions: a transaction rolls back when its callback throws ----
type Baris = { examId: string; id?: string; urutan?: number };
const db = vi.hoisted(() => ({ soal: [] as Baris[], gambar: [] as Baris[], kunci: new Set<string>() }));
vi.mock("@/lib/db", () => {
  const gambar = {
    createMany: async ({ data }: { data: Baris[] }) => void db.gambar.push(...data.map(({ id, examId }) => ({ id, examId }))),
    deleteMany: async ({ where }: { where: { examId: string; id: { notIn: string[] } } }) =>
      void (db.gambar = db.gambar.filter((g) => g.examId !== where.examId || where.id.notIn.includes(g.id!))),
    count: async ({ where }: { where: { examId: string; id: { in: string[] } } }) =>
      db.gambar.filter((g) => g.examId === where.examId && where.id.in.includes(g.id!)).length,
  };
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
        _max: { urutan: Math.max(0, ...db.soal.filter((q) => q.examId === where.examId).map((q) => q.urutan!)) || null },
      }),
      createMany: async ({ data }: { data: Baris[] }) => void db.soal.push(...data),
    },
    gambar,
  };
  return {
    default: {
      $transaction: async (fn: (t: typeof tx) => Promise<void>) => {
        const snap = { soal: [...db.soal], gambar: [...db.gambar], kunci: new Set(db.kunci) };
        try {
          await fn(tx);
        } catch (e) {
          Object.assign(db, snap);
          throw e;
        }
      },
      gambar,
      rateLimit: { findUnique: async ({ where }: { where: { key: string } }) => (db.kunci.has(where.key) ? { key: where.key } : null) },
    },
  };
});
vi.mock("@/lib/guru", () => ({ requireExamOwner: async () => ({}), examLocked: async () => false }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const PNG = (n: number) => `data:image/png;base64,iVBORw0KGgo${"A".repeat(n)}=`;
const esai = (n: number, gambar: string[] = []): ParsedQuestion[] =>
  Array.from({ length: n }, (_, i) =>
    ({ nomor: i + 1, jenis: "ESAI", html: `<p>Soal ${i + 1}${gambar[i] ? `<img src="/api/gambar/${gambar[i]}" />` : ""}</p>`, options: [], kunci: null, errors: [] }) as ParsedQuestion);

beforeEach(() => {
  db.soal = Array.from({ length: 10 }, (_, i) => ({ examId: "e", urutan: i + 1 }));
  db.gambar = [{ id: "gambar-lama", examId: "e" }, { id: "gambar-lain", examId: "x" }];
  db.kunci = new Set();
});

test("impor tambah: gambar dua kiriman, soal sekali terbit; kiriman ulang tidak menggandakan → tepat 15", async () => {
  const { unggahGambarImpor, terbitkanSoal } = await import("@/app/guru/ujian/[id]/soal/actions");
  const a = await unggahGambarImpor("e", [PNG(1), PNG(2), PNG(3)]);
  const b = await unggahGambarImpor("e", [PNG(4), PNG(5)]);
  expect(db.soal).toHaveLength(10); // gambar saja belum mengubah soal
  const items = esai(5, [...a.ids!, ...b.ids!]);
  expect((await terbitkanSoal("e", "tambah", items, "impor-uji-1")).ok).toBe(true);
  // balasan hilang di jalan, guru menekan Lanjutkan: kiriman yang sama tidak menambah soal lagi
  expect((await terbitkanSoal("e", "tambah", items, "impor-uji-1")).ok).toBe(true);
  expect(db.soal).toHaveLength(15);
  expect(db.soal.map((q) => q.urutan)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
});

test("impor ganti: soal lama utuh sampai terbit, lalu tepat 5 soal baru dan gambar lama dibersihkan", async () => {
  const { unggahGambarImpor, terbitkanSoal } = await import("@/app/guru/ujian/[id]/soal/actions");
  const g = await unggahGambarImpor("e", [PNG(1)]);
  expect(db.soal).toHaveLength(10);
  expect((await terbitkanSoal("e", "ganti", esai(5, g.ids), "impor-uji-2")).ok).toBe(true);
  expect(db.soal).toHaveLength(5);
  expect(db.gambar.map((x) => x.id).sort()).toEqual([g.ids![0], "gambar-lain"].sort());
});

test("soal yang memakai gambar ujian lain ditolak tanpa menyentuh soal", async () => {
  const { terbitkanSoal } = await import("@/app/guru/ujian/[id]/soal/actions");
  expect((await terbitkanSoal("e", "ganti", esai(1, ["gambar-lain"]), "impor-uji-3")).ok).toBe(false);
  expect(db.soal).toHaveLength(10);
});

test("kunci impor, mode, atau gambar yang tidak sah ditolak", async () => {
  const { unggahGambarImpor, terbitkanSoal } = await import("@/app/guru/ujian/[id]/soal/actions");
  expect((await terbitkanSoal("e", "ganti", esai(1), "x")).ok).toBe(false);
  expect((await terbitkanSoal("e", "hapus" as "ganti", esai(1), "impor-uji-4")).ok).toBe(false);
  expect((await unggahGambarImpor("e", ["data:text/html;base64,PHA+"])).ok).toBe(false);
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
