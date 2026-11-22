import prisma from "@/lib/db";
import { checkRateLimit } from "@/lib/ratelimit";
import { json, readJson, siswaApi } from "@/lib/exam-access";

/** Idempotent: finishing twice is fine. Submitting early needs the Password Keluar; time-up auto-submit does not. */
export async function POST(req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { exam, attempt } = ctx;
  if (!attempt) return json({ status: "BELUM_MULAI" });
  // 3 s slack: the client timer may fire just before the server clock passes batasWaktu
  const waktuHabis = Date.now() >= attempt.batasWaktu.getTime() - 3000;
  if (attempt.status === "BERJALAN" && !waktuHabis) {
    if (!(await checkRateLimit(`keluar:${attempt.id}`, 20, 5 * 60_000)))
      return json({ error: "Terlalu banyak percobaan. Tunggu beberapa menit." }, 429);
    const { password } = await readJson<{ password: string }>(req);
    // always the current password, so an admin change mid-session applies immediately
    if (!exam.passwordKeluar || password !== exam.passwordKeluar) return json({ error: "Password Keluar salah" });
  }
  if (attempt.status === "BERJALAN")
    await prisma.attempt.update({ where: { id: attempt.id }, data: { status: "SELESAI", selesaiPada: new Date(), terkunci: false } });
  return json({ status: attempt.status === "BERJALAN" ? "SELESAI" : attempt.status });
}
