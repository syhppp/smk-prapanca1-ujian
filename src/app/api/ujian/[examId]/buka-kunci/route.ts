import prisma from "@/lib/db";
import { checkRateLimit } from "@/lib/ratelimit";
import { json, readJson, siswaApi, soalDanJawaban } from "@/lib/exam-access";
import { catatPelanggaran } from "@/lib/violations";

export async function POST(req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { exam, attempt } = ctx;
  if (!attempt || attempt.status !== "BERJALAN") return json({ ok: false, error: "Ujian tidak sedang berjalan" });
  if (!(await checkRateLimit(`keluar:${attempt.id}`, 20, 5 * 60_000)))
    return json({ ok: false, error: "Terlalu banyak percobaan. Tunggu beberapa menit." }, 429);
  const { password } = await readJson<{ password: string }>(req);
  // always the current password, so an admin change mid-session applies immediately
  if (!exam.passwordKeluar || password !== exam.passwordKeluar) {
    await catatPelanggaran(attempt, "password_salah");
    return json({ ok: false, error: "Password salah, tercatat sebagai pelanggaran" });
  }
  await prisma.attempt.update({ where: { id: attempt.id }, data: { terkunci: false } });
  return json({ ok: true, ...(await soalDanJawaban(examId, attempt.id)) });
}
