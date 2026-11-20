import prisma from "@/lib/db";
import { bolehMulai, hitungBatasWaktu } from "@/lib/attempt";
import { checkRateLimit } from "@/lib/ratelimit";
import { json, readJson, siswaApi } from "@/lib/exam-access";

export async function POST(req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { user, exam, attempt } = ctx;
  const now = new Date();

  if (attempt?.status === "SELESAI") return json({ error: "Ujian ini sudah selesai Anda kerjakan" }, 409);
  if (attempt?.status === "DIPUTUS") return json({ error: "Akses Anda diputus. Hubungi pengawas." }, 403);
  if (!bolehMulai(exam, user, now)) return json({ error: "Ujian belum dibuka atau sudah ditutup" }, 403);
  if (!exam.passwordMasuk) return json({ error: "Ujian belum dibuka admin" }, 403);
  if (!(await checkRateLimit(`masuk:${user.id}:${examId}`, 10, 5 * 60_000)))
    return json({ error: "Terlalu banyak percobaan. Tunggu 5 menit." }, 429);
  const { password } = await readJson<{ password: string }>(req);
  if (password !== exam.passwordMasuk) return json({ error: "Password masuk salah" }, 403);
  if ((await prisma.question.count({ where: { examId } })) === 0) return json({ error: "Soal ujian belum tersedia" }, 409);

  if (!attempt) {
    // lastSeen == mulai marks "page never loaded yet"; the first state call does not count as a reload
    await prisma.attempt
      .create({
        data: { examId, userId: user.id, mulai: now, lastSeen: now, batasWaktu: hitungBatasWaktu(now, exam.durasiMenit, exam.selesai) },
      })
      .catch((e) => {
        if (e?.code !== "P2002") throw e; // double tap: the other request already created it
      });
  }
  return json({ ok: true });
}
