"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";

export async function simpanPengaturan(_p: { ok: boolean; pesan: string } | null, form: FormData) {
  await requireRole("ADMIN");
  const id = String(form.get("id"));
  const passwordMasuk = String(form.get("passwordMasuk") ?? "").trim();
  const passwordKeluar = String(form.get("passwordKeluar") ?? "").trim();
  const ambangPelanggaran = Number(form.get("ambangPelanggaran"));
  if (!passwordMasuk || !passwordKeluar) return { ok: false, pesan: "Password masuk dan keluar wajib diisi" };
  if (passwordMasuk === passwordKeluar) return { ok: false, pesan: "Password masuk dan keluar harus berbeda" };
  if (!Number.isInteger(ambangPelanggaran) || ambangPelanggaran < 0) return { ok: false, pesan: "Ambang harus angka 0 atau lebih" };
  await prisma.exam.update({ where: { id }, data: { passwordMasuk, passwordKeluar, ambangPelanggaran } });
  revalidatePath(`/admin/ujian/${id}`);
  return { ok: true, pesan: "Tersimpan dan langsung berlaku" };
}

export async function putusAkses(examId: string, userId: string): Promise<void> {
  await requireRole("ADMIN");
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) return;
  // no attempt yet → create a cut one so the student cannot start
  await prisma.attempt.upsert({
    where: { examId_userId: { examId, userId } },
    update: { status: "DIPUTUS", terkunci: false },
    create: { examId, userId, status: "DIPUTUS", batasWaktu: new Date() },
  });
}

/** Deletes the attempt and its answers; violations stay as history. The student restarts with full time. */
export async function bukaAkses(examId: string, userId: string): Promise<void> {
  await requireRole("ADMIN");
  await prisma.attempt.deleteMany({ where: { examId, userId, status: "DIPUTUS" } });
}
