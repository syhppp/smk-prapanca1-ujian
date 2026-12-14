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

export async function simpanSoalChunk(
  examId: string,
  mode: "ganti" | "tambah",
  first: boolean,
  items: ParsedQuestion[],
  /** `<import uuid>:<chunk index>`: a chunk resent after a lost answer is skipped instead of added twice. */
  kunciImpor: string,
): Promise<{ ok: boolean; pesan: string }> {
  await requireExamOwner(examId);
  if (!/^[\w-]{8,64}:\d{1,4}$/.test(String(kunciImpor))) return { ok: false, pesan: "Data impor tidak valid. Muat ulang halaman lalu impor lagi." };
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
  const gambar: { id: string; mime: string; base64: string }[] = [];
  const clean = (html: string) => {
    const r = extractDataImages(sanitizeHtml(html), randomUUID);
    gambar.push(...r.images);
    return r.html;
  };
  const rows = items.map((q) => ({
    jenis: q.jenis,
    html: clean(q.html),
    options: q.jenis === "PG" ? q.options.map((o) => ({ huruf: o.huruf, html: clean(o.html) })) : undefined,
    kunci: q.jenis === "PG" ? q.kunci : null,
  }));
  // the marker is written in the same transaction as the questions, so "marker exists" means "chunk applied"
  // (stored in the generic expiring-key table; nothing else reads impor: keys)
  const penanda = `impor:${examId}:${kunciImpor}`;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.rateLimit.create({ data: { key: penanda, count: 1, resetAt: new Date(Date.now() + 24 * 3600_000) } });
      if (first && mode === "ganti") {
        await tx.question.deleteMany({ where: { examId } });
        await tx.gambar.deleteMany({ where: { examId } });
      }
      const max = await tx.question.aggregate({ where: { examId }, _max: { urutan: true } });
      let urutan = max._max.urutan ?? 0;
      await tx.gambar.createMany({ data: gambar.map((g) => ({ id: g.id, examId, mime: g.mime, data: Buffer.from(g.base64, "base64") })) });
      await tx.question.createMany({ data: rows.map((r) => ({ ...r, examId, urutan: ++urutan })) });
    });
  } catch (e) {
    // duplicate marker = this chunk was applied by an earlier request whose answer was lost
    if ((e as { code?: string }).code !== "P2002" || !(await prisma.rateLimit.findUnique({ where: { key: penanda } }))) throw e;
    return { ok: true, pesan: "Bagian ini sudah tersimpan sebelumnya" };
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
