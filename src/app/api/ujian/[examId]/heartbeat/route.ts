import prisma from "@/lib/db";
import { json, siswaApi, sisaMs } from "@/lib/exam-access";

export async function POST(_req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { attempt } = ctx;
  if (!attempt) return json({ status: "BELUM_MULAI" });
  if (attempt.status !== "BERJALAN") return json({ status: attempt.status });
  await prisma.attempt.update({ where: { id: attempt.id }, data: { lastSeen: new Date() } });
  return json({ status: attempt.status, terkunci: attempt.terkunci, sisaMs: sisaMs(attempt) });
}
