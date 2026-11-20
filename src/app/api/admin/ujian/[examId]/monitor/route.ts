import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { json } from "@/lib/exam-access";
import { statusEfektif, terindikasi } from "@/lib/attempt";

export type MonitorRow = {
  userId: string; nama: string; username: string; kelas: string;
  status: "BELUM_MULAI" | "MENGERJAKAN" | "TERKUNCI" | "SELESAI" | "DIPUTUS";
  online: boolean; pelanggaran: number; terindikasi: boolean; terakhir: string | null;
  detail: { jenis: string; mengunci: boolean; createdAt: string }[];
};

const ORDER = { TERKUNCI: 0, MENGERJAKAN: 1, BELUM_MULAI: 2, DIPUTUS: 3, SELESAI: 4 };

export async function GET(_req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return json({ error: "Khusus admin" }, 403);
  const { examId } = await params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) return json({ error: "Ujian tidak ditemukan" }, 404);

  const [students, attempts] = await Promise.all([
    prisma.user.findMany({ where: { role: "SISWA", kelas: { in: exam.kelas } }, orderBy: [{ kelas: "asc" }, { nama: "asc" }] }),
    prisma.attempt.findMany({ where: { examId } }),
  ]);
  const violations = await prisma.violation.findMany({
    where: { examId, attemptId: { in: attempts.map((a) => a.id) } },
    orderBy: { createdAt: "desc" },
  });
  const now = new Date();
  const rows: MonitorRow[] = students.map((s) => {
    const a = attempts.find((x) => x.userId === s.id);
    const v = a ? violations.filter((x) => x.attemptId === a.id) : [];
    const pelanggaran = v.filter((x) => x.mengunci).length;
    const st = a ? statusEfektif(a, now) : null;
    return {
      userId: s.id, nama: s.nama, username: s.username, kelas: s.kelas ?? "",
      status: !a ? "BELUM_MULAI" : st === "BERJALAN" ? (a.terkunci ? "TERKUNCI" : "MENGERJAKAN") : st!,
      online: !!a && st === "BERJALAN" && now.getTime() - a.lastSeen.getTime() < 30_000,
      pelanggaran,
      terindikasi: terindikasi(pelanggaran, exam.ambangPelanggaran),
      terakhir: v[0]?.createdAt.toISOString() ?? null,
      detail: v.map((x) => ({ jenis: x.jenis, mengunci: x.mengunci, createdAt: x.createdAt.toISOString() })),
    };
  });
  rows.sort(
    (x, y) =>
      Number(y.terindikasi) - Number(x.terindikasi) ||
      (y.terakhir ?? "").localeCompare(x.terakhir ?? "") ||
      ORDER[x.status] - ORDER[y.status] ||
      x.nama.localeCompare(y.nama),
  );
  const count = (s: MonitorRow["status"]) => rows.filter((r) => r.status === s).length;
  return json({
    ringkasan: { belumMulai: count("BELUM_MULAI"), mengerjakan: count("MENGERJAKAN"), terkunci: count("TERKUNCI"), selesai: count("SELESAI"), diputus: count("DIPUTUS") },
    siswa: rows,
  });
}
