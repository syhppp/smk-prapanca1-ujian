import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import ExamClient from "./ExamClient";

export default async function UjianPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole("SISWA");
  const exam = await prisma.exam.findUnique({ where: { id }, select: { id: true, judul: true, mapel: true, jenis: true, durasiMenit: true, kelas: true } });
  if (!exam || !user.kelas || !exam.kelas.includes(user.kelas)) notFound();
  const attempt = await prisma.attempt.findUnique({ where: { examId_userId: { examId: id, userId: user.id } }, select: { id: true } });
  return (
    <ExamClient
      examId={exam.id}
      judul={`${exam.mapel} · ${exam.jenis}`}
      durasiMenit={exam.durasiMenit}
      nama={user.nama}
      sudahMulai={!!attempt}
    />
  );
}
