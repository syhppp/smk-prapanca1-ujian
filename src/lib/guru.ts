import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";

/** Guru who owns the exam, or any admin. 404 otherwise. */
export async function requireExamOwner(examId: string) {
  const user = await requireRole("GURU", "ADMIN");
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam || (user.role === "GURU" && exam.guruId !== user.id)) notFound();
  return { user, exam };
}

/** Questions are frozen once any student has an attempt. */
export async function examLocked(examId: string): Promise<boolean> {
  return (await prisma.attempt.count({ where: { examId } })) > 0;
}

export async function daftarKelas(): Promise<string[]> {
  const rows = await prisma.user.findMany({ where: { role: "SISWA" }, distinct: ["kelas"], select: { kelas: true }, orderBy: { kelas: "asc" } });
  return rows.map((r) => r.kelas!).filter(Boolean);
}

/** Subjects this teacher already uses (exams and materials), offered as suggestions. */
export async function mapelSaya(guruId: string): Promise<string[]> {
  const [a, b] = await Promise.all([
    prisma.exam.findMany({ where: { guruId }, distinct: ["mapel"], select: { mapel: true } }),
    prisma.materi.findMany({ where: { guruId }, distinct: ["mapel"], select: { mapel: true } }),
  ]);
  return [...new Set([...a, ...b].map((x) => x.mapel))].sort();
}
