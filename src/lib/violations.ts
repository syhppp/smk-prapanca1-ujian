import type { Attempt } from "@prisma/client";
import prisma from "@/lib/db";
import { dihitung, isDuplikat, jenisMengunci, type JenisPelanggaran } from "@/lib/attempt";

/**
 * Log a violation for the attempt and lock it for locking kinds. Returns the new lock state.
 * `mengunci` on the row means "counts toward the threshold": a locking event while not already locked.
 * Wrong passwords and events while already locked are kept as notes.
 */
export async function catatPelanggaran(attempt: Attempt, jenis: JenisPelanggaran): Promise<boolean> {
  const mengunci = dihitung(jenis, attempt.terkunci);
  const kunci = jenisMengunci(jenis) && attempt.status === "BERJALAN";
  if (jenis !== "password_salah") {
    const last = await prisma.violation.findFirst({
      where: { attemptId: attempt.id, mengunci, jenis: { not: "password_salah" } },
      orderBy: { createdAt: "desc" },
    });
    if (isDuplikat(last, new Date(), mengunci)) {
      if (kunci && !attempt.terkunci) await prisma.attempt.update({ where: { id: attempt.id }, data: { terkunci: true } });
      return attempt.terkunci || kunci;
    }
  }
  await prisma.violation.create({ data: { examId: attempt.examId, userId: attempt.userId, attemptId: attempt.id, jenis, mengunci } });
  if (kunci && !attempt.terkunci) {
    await prisma.attempt.update({ where: { id: attempt.id }, data: { terkunci: true } });
    return true;
  }
  return attempt.terkunci;
}

/** When the attempt was last locked (its latest counted violation), for the short save window after a lock. */
export async function terkunciSejak(attemptId: string): Promise<Date | null> {
  const v = await prisma.violation.findFirst({ where: { attemptId, mengunci: true }, orderBy: { createdAt: "desc" } });
  return v?.createdAt ?? null;
}
