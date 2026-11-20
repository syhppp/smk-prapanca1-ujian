"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireExamOwner } from "@/lib/guru";

export async function setKoreksi(answerId: string, benar: boolean): Promise<void> {
  const a = await prisma.answer.findUnique({ where: { id: answerId }, include: { attempt: true } });
  if (!a) return;
  await requireExamOwner(a.attempt.examId);
  await prisma.answer.update({ where: { id: answerId }, data: { koreksi: benar } });
}

/** Every finished attempt with an empty or missing essay answer gets koreksi = false. */
export async function tandaiKosongSalah(examId: string): Promise<void> {
  await requireExamOwner(examId);
  const [esai, attempts] = await Promise.all([
    prisma.question.findMany({ where: { examId, jenis: "ESAI" }, select: { id: true } }),
    // only finished attempts: a student still working may yet answer
    prisma.attempt.findMany({ where: { examId, status: "SELESAI" }, include: { answers: true } }),
  ]);
  const ops = [];
  for (const at of attempts)
    for (const q of esai) {
      const a = at.answers.find((x) => x.questionId === q.id);
      if (a && (a.teks ?? "").trim()) continue;
      ops.push(
        prisma.answer.upsert({
          where: { attemptId_questionId: { attemptId: at.id, questionId: q.id } },
          update: { koreksi: false },
          create: { attemptId: at.id, questionId: q.id, koreksi: false },
        }),
      );
    }
  await prisma.$transaction(ops);
  revalidatePath(`/guru/ujian/${examId}/koreksi`);
}
