import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { json } from "@/lib/exam-access";
import { activityFeed, buildMonitor, examsToWatch } from "@/lib/pantau";

/** GET /api/admin/pantau            → every exam being watched now (+ supervision feed)
 *  GET /api/admin/pantau?exam=<id>  → one exam, all its students */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return json({ error: "Khusus admin" }, 403);
  const examId = new URL(req.url).searchParams.get("exam");
  const exams = examId ? await prisma.exam.findMany({ where: { id: examId } }) : await examsToWatch();
  if (examId && !exams.length) return json({ error: "Ujian tidak ditemukan" }, 404);
  const [rows, feed] = await Promise.all([buildMonitor(exams), activityFeed(exams.map((e) => e.id), 30)]);
  return json({ rows, feed, exams: exams.map((e) => ({ id: e.id, label: `${e.mapel} · ${e.judul}` })) });
}
