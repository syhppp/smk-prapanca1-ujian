"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { tutupSaatDibuka } from "@/lib/attempt";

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

/** Close now: no new starts; running attempts get their deadline moved to now (the 2-minute grace still applies). */
export async function tutupUjian(examId: string): Promise<void> {
  await requireRole("ADMIN");
  const now = new Date();
  await prisma.exam.update({ where: { id: examId }, data: { selesai: new Date(now.getTime() - 1000) } });
  await prisma.attempt.updateMany({ where: { examId, status: "BERJALAN", batasWaktu: { gt: now } }, data: { batasWaktu: now } });
  revalidatePath("/admin", "layout");
}

/**
 * Open now for the exam's duration plus 30 minutes. Only offered for an exam that is not open, so a later scheduled
 * end (e.g. tomorrow's slot) is replaced: keeping it left the exam open until then, unlike what the dialog said.
 */
export async function bukaUjian(examId: string): Promise<{ ok: boolean; pesan?: string; selesai?: string }> {
  await requireRole("ADMIN");
  const exam = await prisma.exam.findUnique({ where: { id: examId }, include: { _count: { select: { questions: true } } } });
  if (!exam) return { ok: false, pesan: "Ujian tidak ditemukan" };
  if (!exam._count.questions) return { ok: false, pesan: "Ujian belum punya soal" };
  if (!exam.passwordMasuk || !exam.passwordKeluar) return { ok: false, pesan: "Atur Password Masuk & Keluar dulu" };
  const now = Date.now();
  const selesai = tutupSaatDibuka(now, exam.durasiMenit);
  await prisma.exam.update({
    where: { id: examId },
    data: { mulai: new Date(Math.min(exam.mulai.getTime(), now)), selesai },
  });
  revalidatePath("/admin", "layout");
  return { ok: true, selesai: selesai.toISOString() };
}

/** Deletes the attempt and its answers; violations stay as history. The student restarts with full time. */
export async function bukaAkses(examId: string, userId: string): Promise<void> {
  await requireRole("ADMIN");
  await prisma.attempt.deleteMany({ where: { examId, userId, status: "DIPUTUS" } });
}
