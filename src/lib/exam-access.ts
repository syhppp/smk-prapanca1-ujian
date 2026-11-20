import { NextResponse } from "next/server";
import type { Attempt, Exam, Question, User } from "@prisma/client";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { statusEfektif } from "@/lib/attempt";

export type StudentQuestion = { id: string; urutan: number; jenis: "PG" | "ESAI"; html: string; options: { huruf: string; html: string }[] };

/** Never send `kunci` to a student. */
export function toStudentQuestion(q: Question): StudentQuestion {
  return { id: q.id, urutan: q.urutan, jenis: q.jenis, html: q.html, options: (q.options ?? []) as StudentQuestion["options"] };
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

type Ctx = { user: User; exam: Exam; attempt: Attempt | null };

/** For student API routes: the logged-in SISWA and an exam meant for their kelas. Returns a Response on failure. */
export async function siswaApi(examId: string): Promise<Ctx | Response> {
  const user = await getCurrentUser();
  if (!user || user.role !== "SISWA") return json({ error: "Silakan login ulang" }, 401);
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam || !user.kelas || !exam.kelas.includes(user.kelas)) return json({ error: "Ujian tidak ditemukan" }, 404);
  let attempt = await prisma.attempt.findUnique({ where: { examId_userId: { examId, userId: user.id } } });
  // persist the time-up transition lazily, so a student who never pressed Selesai is still finished
  if (attempt && statusEfektif(attempt, new Date()) !== attempt.status)
    attempt = await prisma.attempt.update({ where: { id: attempt.id }, data: { status: "SELESAI", selesaiPada: attempt.batasWaktu } });
  return { user, exam, attempt };
}

export async function soalDanJawaban(examId: string, attemptId: string) {
  const [questions, answers] = await Promise.all([
    prisma.question.findMany({ where: { examId }, orderBy: { urutan: "asc" } }),
    prisma.answer.findMany({ where: { attemptId }, select: { questionId: true, pilihan: true, teks: true, ragu: true } }),
  ]);
  return { questions: questions.map(toStudentQuestion), answers };
}

export const sisaMs =(a: Attempt) => Math.max(0, a.batasWaktu.getTime() - Date.now());

export async function readJson<T>(req: Request): Promise<Partial<T>> {
  try {
    return JSON.parse(await req.text()) as Partial<T>;
  } catch {
    return {};
  }
}
