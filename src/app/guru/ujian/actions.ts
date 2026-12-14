"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ExamType } from "@prisma/client";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { examLocked, requireExamOwner } from "@/lib/guru";
import { whereBerjalan } from "@/lib/attempt";

export type FormResult = { ok: boolean; pesan: string } | null;

export async function simpanUjian(_p: FormResult, form: FormData): Promise<FormResult> {
  const id = String(form.get("id") ?? "");
  const user = id ? (await requireExamOwner(id)).user : await requireRole("GURU", "ADMIN");
  const data = {
    judul: String(form.get("judul") ?? "").trim(),
    mapel: String(form.get("mapel") ?? "").trim(),
    jenis: String(form.get("jenis")) as ExamType,
    kelas: form.getAll("kelas").map(String).filter(Boolean),
    durasiMenit: Number(form.get("durasiMenit")),
    mulai: new Date(String(form.get("mulaiISO"))),
    selesai: new Date(String(form.get("selesaiISO"))),
    bobotPG: Number(form.get("bobotPG")),
    bobotEsai: Number(form.get("bobotEsai")),
  };
  const err =
    !data.judul || !data.mapel ? "Judul dan mapel wajib diisi"
    : !["STS", "SAS"].includes(data.jenis) ? "Jenis harus STS atau SAS"
    : data.kelas.length === 0 ? "Pilih minimal satu kelas"
    : !Number.isInteger(data.durasiMenit) || data.durasiMenit < 1 ? "Durasi minimal 1 menit"
    : isNaN(+data.mulai) || isNaN(+data.selesai) ? "Jadwal belum diisi"
    : data.selesai <= data.mulai ? "Jadwal selesai harus setelah jadwal mulai"
    : !Number.isInteger(data.bobotPG) || !Number.isInteger(data.bobotEsai) || data.bobotPG < 0 || data.bobotEsai < 0 || data.bobotPG + data.bobotEsai !== 100
      ? "Bobot PG + bobot esai harus 100"
    : null;
  if (err) return { ok: false, pesan: err };
  if (id) {
    await prisma.exam.update({ where: { id }, data });
    revalidatePath("/guru");
    return { ok: true, pesan: "Tersimpan" };
  }
  const exam = await prisma.exam.create({ data: { ...data, guruId: user.id } });
  redirect(`/guru/ujian/${exam.id}/soal`);
}

/** Hapus ujian yang tak terpakai dari daftar, termasuk yang sudah punya hasil. Ditolak bila masih ada siswa yang mengerjakan. */
export async function hapusUjianPermanen(id: string): Promise<{ ok: boolean; pesan?: string }> {
  await requireExamOwner(id);
  const aktif = await prisma.attempt.count({ where: { examId: id, ...whereBerjalan(new Date()) } });
  if (aktif > 0) return { ok: false, pesan: `${aktif} siswa masih mengerjakan. Tutup ujian dulu.` };
  await prisma.exam.delete({ where: { id } });
  revalidatePath("/guru");
  revalidatePath("/admin/ujian");
  return { ok: true };
}

export async function hapusUjian(form: FormData): Promise<void> {
  const id = String(form.get("id"));
  await requireExamOwner(id);
  if (await examLocked(id)) return;
  await prisma.exam.delete({ where: { id } });
  redirect("/guru");
}
