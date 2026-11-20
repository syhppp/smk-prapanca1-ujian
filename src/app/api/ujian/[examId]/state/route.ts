import prisma from "@/lib/db";
import { isMuatUlang } from "@/lib/attempt";
import { json, siswaApi, sisaMs, soalDanJawaban } from "@/lib/exam-access";
import { catatPelanggaran } from "@/lib/violations";

/** Called once per page load. A second load of a running attempt (reload, reopened tab, other phone) locks it. */
export async function GET(_req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { attempt } = ctx;
  if (!attempt) return json({ status: "BELUM_MULAI" });
  if (attempt.status !== "BERJALAN") return json({ status: attempt.status });

  const now = new Date();
  let terkunci = attempt.terkunci;
  if (isMuatUlang(attempt, now)) terkunci = await catatPelanggaran(attempt, "muat_ulang");
  await prisma.attempt.update({ where: { id: attempt.id }, data: { lastSeen: now } });

  // a locked attempt gets no questions: they come with a successful buka-kunci
  return json({
    status: attempt.status,
    terkunci,
    sisaMs: sisaMs(attempt),
    attemptKey: attempt.id,
    ...(terkunci ? { questions: [], answers: [] } : await soalDanJawaban(examId, attempt.id)),
  });
}
