"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { examLocked, requireExamOwner } from "@/lib/guru";
import { sanitizeHtml } from "@/lib/sanitize";
import type { ParsedQuestion } from "@/lib/import/parse";
import { extractDataImages } from "@/lib/images";
import { randomUUID } from "node:crypto";

const LOCKED = "Soal tidak bisa diubah karena ujian sudah dikerjakan siswa";
const LETTERS = "ABCDE";

const IMPOR_TIDAK_SAH = "Data impor tidak valid. Muat ulang halaman lalu impor lagi.";

/**
 * Import step 1: store the embedded images (in batches under the body limit).
 * Students cannot see them until terbitkanSoal references them; unused ones are removed by the next "ganti" import.
 */
export async function unggahGambarImpor(examId: string, dataUrls: string[]): Promise<{ ok: boolean; pesan: string; ids?: string[] }> {
  await requireExamOwner(examId);
  if (!Array.isArray(dataUrls) || dataUrls.length === 0 || dataUrls.length > 200) return { ok: false, pesan: IMPOR_TIDAK_SAH };
  if (await examLocked(examId)) return { ok: false, pesan: LOCKED };
  const data = [];
  for (const u of dataUrls) {
    const m = /^data:(image\/[a-z+.-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(String(u));
    if (!m) return { ok: false, pesan: "Ada gambar yang tidak bisa dibaca. Simpan ulang gambar itu di Word lalu impor lagi." };
    data.push({ id: randomUUID(), examId, mime: m[1], data: Buffer.from(m[2], "base64") });
  }
  await prisma.gambar.createMany({ data });
  return { ok: true, pesan: "", ids: data.map((g) => g.id) };
}

/**
 * Import step 2: publish every question of the file in one transaction, so students see either the old set or the
 * complete new one. `kunciImpor` (one per import) turns a resend after a lost answer into a no-op instead of a second copy.
 */
export async function terbitkanSoal(
  examId: string,
  mode: "ganti" | "tambah",
  items: ParsedQuestion[],
  kunciImpor: string,
): Promise<{ ok: boolean; pesan: string }> {
  await requireExamOwner(examId);
  if ((mode !== "ganti" && mode !== "tambah") || !Array.isArray(items) || !/^[\w-]{8,64}$/.test(String(kunciImpor)))
    return { ok: false, pesan: IMPOR_TIDAK_SAH };
  if (await examLocked(examId)) return { ok: false, pesan: LOCKED };
  for (const q of items) {
    const okPG =
      q.jenis === "PG" &&
      q.options.length >= 2 &&
      q.options.length <= 5 &&
      q.options.every((o, i) => o.huruf === LETTERS[i]) &&
      q.options.some((o) => o.huruf === q.kunci);
    if (!(okPG || (q.jenis === "ESAI" && q.options.length === 0)) || q.errors.length)
      return { ok: false, pesan: `Soal nomor ${q.nomor} tidak valid` };
  }
  const dipakai = new Set<string>(); // images from step 1 that these questions use
  const gambar: { id: string; mime: string; base64: string }[] = []; // data: images still inline
  const clean = (html: string) => {
    const bersih = sanitizeHtml(html);
    for (const m of bersih.matchAll(/src="\/api\/gambar\/([\w-]+)"/g)) dipakai.add(m[1]);
    const r = extractDataImages(bersih, randomUUID);
    gambar.push(...r.images);
    return r.html;
  };
  const rows = items.map((q) => ({
    jenis: q.jenis,
    html: clean(q.html),
    options: q.jenis === "PG" ? q.options.map((o) => ({ huruf: o.huruf, html: clean(o.html) })) : undefined,
    kunci: q.jenis === "PG" ? q.kunci : null,
  }));
  // only this exam's images: otherwise a "ganti" import of the other exam would break these questions
  if ((await prisma.gambar.count({ where: { examId, id: { in: [...dipakai] } } })) !== dipakai.size) return { ok: false, pesan: IMPOR_TIDAK_SAH };
  // the marker is written in the same transaction as the questions, so "marker exists" means "import published"
  // (stored in the generic expiring-key table; nothing else reads impor: keys)
  const penanda = `impor:${examId}:${kunciImpor}`;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.rateLimit.create({ data: { key: penanda, count: 1, resetAt: new Date(Date.now() + 24 * 3600_000) } });
      if (mode === "ganti") {
        await tx.question.deleteMany({ where: { examId } });
        await tx.gambar.deleteMany({ where: { examId, id: { notIn: [...dipakai] } } });
      }
      const max = await tx.question.aggregate({ where: { examId }, _max: { urutan: true } });
      let urutan = max._max.urutan ?? 0;
      await tx.gambar.createMany({ data: gambar.map((g) => ({ id: g.id, examId, mime: g.mime, data: Buffer.from(g.base64, "base64") })) });
      await tx.question.createMany({ data: rows.map((r) => ({ ...r, examId, urutan: ++urutan })) });
    });
  } catch (e) {
    // duplicate marker = an earlier request already published this import and its answer was lost
    if ((e as { code?: string }).code !== "P2002" || !(await prisma.rateLimit.findUnique({ where: { key: penanda } }))) throw e;
  }
  revalidatePath(`/guru/ujian/${examId}/soal`);
  return { ok: true, pesan: `${items.length} soal tersimpan` };
}

export async function hapusSoal(form: FormData): Promise<void> {
  const q = await prisma.question.findUnique({ where: { id: String(form.get("id")) } });
  if (!q) return;
  await requireExamOwner(q.examId);
  if (await examLocked(q.examId)) return;
  await prisma.question.delete({ where: { id: q.id } });
  revalidatePath(`/guru/ujian/${q.examId}/soal`);
}

/** The PG key stays editable even after students started; scores are computed from the current key. */
export async function ubahKunci(form: FormData): Promise<void> {
  const q = await prisma.question.findUnique({ where: { id: String(form.get("id")) } });
  if (!q || q.jenis !== "PG") return;
  await requireExamOwner(q.examId);
  const kunci = String(form.get("kunci"));
  const options = (q.options ?? []) as { huruf: string }[];
  if (!options.some((o) => o.huruf === kunci)) return;
  await prisma.question.update({ where: { id: q.id }, data: { kunci } });
  revalidatePath(`/guru/ujian/${q.examId}/soal`);
}
