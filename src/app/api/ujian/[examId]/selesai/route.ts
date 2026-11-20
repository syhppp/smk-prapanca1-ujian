import prisma from "@/lib/db";
import { json, siswaApi } from "@/lib/exam-access";

/** Idempotent: finishing twice is fine. */
export async function POST(_req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { attempt } = ctx;
  if (!attempt) return json({ status: "BELUM_MULAI" });
  if (attempt.status === "BERJALAN")
    await prisma.attempt.update({ where: { id: attempt.id }, data: { status: "SELESAI", selesaiPada: new Date(), terkunci: false } });
  return json({ status: attempt.status === "BERJALAN" ? "SELESAI" : attempt.status });
}
