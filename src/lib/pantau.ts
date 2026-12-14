import type { Exam } from "@prisma/client";
import prisma from "@/lib/db";
import { LABEL_PELANGGARAN, statusEfektif, terindikasi, whereBerjalan, type JenisPelanggaran } from "@/lib/attempt";

/** Exam availability by schedule (admin "Tutup/Buka ujian" moves the schedule). */
export function examStatus(e: { mulai: Date; selesai: Date }, now: Date): { k: "jadwal" | "buka" | "tutup"; l: string; c: string } {
  if (now < e.mulai) return { k: "jadwal", l: "Terjadwal", c: "p-blue" };
  if (now > e.selesai) return { k: "tutup", l: "Ditutup", c: "p-gray" };
  return { k: "buka", l: "Dibuka", c: "p-green" };
}

export type RowStatus = "BELUM_MULAI" | "MENGERJAKAN" | "TERKUNCI" | "SELESAI" | "DIPUTUS";
export type MonitorRow = {
  examId: string; ujian: string; jenis: string; jumlahSoal: number;
  userId: string; nama: string; username: string; kelas: string;
  status: RowStatus; online: boolean; dijawab: number;
  pelanggaran: number; catatan: number; terindikasi: boolean; terakhir: string | null;
  detail: { jenis: string; label: string; mengunci: boolean; createdAt: string }[];
};

const ORDER: Record<RowStatus, number> = { TERKUNCI: 0, MENGERJAKAN: 1, BELUM_MULAI: 2, DIPUTUS: 3, SELESAI: 4 };

/** One row per student of each exam's classes (students who have not started included). */
export async function buildMonitor(exams: Exam[], now = new Date()): Promise<MonitorRow[]> {
  if (!exams.length) return [];
  const examIds = exams.map((e) => e.id);
  const [students, attempts, soal] = await Promise.all([
    prisma.user.findMany({ where: { role: "SISWA", kelas: { in: [...new Set(exams.flatMap((e) => e.kelas))] } }, orderBy: { nama: "asc" } }),
    prisma.attempt.findMany({ where: { examId: { in: examIds } } }),
    prisma.question.groupBy({ by: ["examId"], where: { examId: { in: examIds } }, _count: true }),
  ]);
  const attemptIds = attempts.map((a) => a.id);
  const [violations, dijawab] = await Promise.all([
    prisma.violation.findMany({ where: { attemptId: { in: attemptIds } }, orderBy: { createdAt: "desc" } }),
    prisma.answer.groupBy({
      by: ["attemptId"],
      where: { attemptId: { in: attemptIds }, OR: [{ pilihan: { not: null } }, { AND: [{ teks: { not: null } }, { NOT: { teks: "" } }] }] },
      _count: true,
    }),
  ]);
  const soalOf = new Map(soal.map((s) => [s.examId, s._count]));
  const dijawabOf = new Map(dijawab.map((d) => [d.attemptId, d._count]));

  const rows: MonitorRow[] = [];
  for (const e of exams)
    for (const s of students.filter((x) => x.kelas && e.kelas.includes(x.kelas))) {
      const a = attempts.find((x) => x.examId === e.id && x.userId === s.id);
      const v = a ? violations.filter((x) => x.attemptId === a.id) : [];
      const st = a ? statusEfektif(a, now) : null;
      const pelanggaran = v.filter((x) => x.mengunci).length;
      rows.push({
        examId: e.id, ujian: `${e.mapel} · ${e.judul}`, jenis: e.jenis, jumlahSoal: soalOf.get(e.id) ?? 0,
        userId: s.id, nama: s.nama, username: s.username, kelas: s.kelas ?? "",
        status: !a ? "BELUM_MULAI" : st === "BERJALAN" ? (a.terkunci ? "TERKUNCI" : "MENGERJAKAN") : (st as RowStatus),
        online: !!a && st === "BERJALAN" && now.getTime() - a.lastSeen.getTime() < 30_000,
        dijawab: a ? (dijawabOf.get(a.id) ?? 0) : 0,
        pelanggaran, catatan: v.length - pelanggaran,
        terindikasi: terindikasi(pelanggaran, e.ambangPelanggaran),
        terakhir: v[0]?.createdAt.toISOString() ?? null,
        detail: v.map((x) => ({ jenis: x.jenis, label: LABEL_PELANGGARAN[x.jenis as JenisPelanggaran] ?? x.jenis, mengunci: x.mengunci, createdAt: x.createdAt.toISOString() })),
      });
    }
  return rows.sort(
    (x, y) => Number(y.terindikasi) - Number(x.terindikasi) || ORDER[x.status] - ORDER[y.status] || (y.terakhir ?? "").localeCompare(x.terakhir ?? "") || x.nama.localeCompare(y.nama),
  );
}

export type FeedItem = { at: string; icon: "play" | "check" | "alert" | "info"; tone: "" | "green" | "red" | "gray"; who: string; what: string };

/** Supervision log: starts, submissions and violations, newest first. */
export async function activityFeed(examIds: string[] | null, limit: number): Promise<FeedItem[]> {
  const where = examIds ? { examId: { in: examIds } } : {};
  // starts and submissions are fetched separately: the latest submission may belong to someone who started long ago
  const [mulai, kumpul, violations] = await Promise.all([
    prisma.attempt.findMany({ where: { ...where, status: { not: "DIPUTUS" } }, orderBy: { mulai: "desc" }, take: limit, include: { user: true, exam: true } }),
    prisma.attempt.findMany({ where: { ...where, selesaiPada: { not: null } }, orderBy: { selesaiPada: "desc" }, take: limit, include: { user: true, exam: true } }),
    prisma.violation.findMany({ where, orderBy: { createdAt: "desc" }, take: limit, include: { user: true, exam: true } }),
  ]);
  const ev: FeedItem[] = [];
  for (const a of mulai)
    ev.push({ at: a.mulai.toISOString(), icon: "play", tone: "", who: a.user.nama, what: `Mulai mengerjakan · ${a.exam.mapel} ${a.exam.jenis}` });
  for (const a of kumpul)
    ev.push({ at: a.selesaiPada!.toISOString(), icon: "check", tone: "green", who: a.user.nama, what: `Mengumpulkan jawaban · ${a.exam.mapel} ${a.exam.jenis}` });
  for (const v of violations)
    ev.push({
      at: v.createdAt.toISOString(), icon: v.mengunci ? "alert" : "info", tone: v.mengunci ? "red" : "gray", who: v.user.nama,
      what: `${LABEL_PELANGGARAN[v.jenis as JenisPelanggaran] ?? v.jenis} · ${v.exam.mapel} ${v.exam.jenis}`,
    });
  return ev.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

export type ExamCard = {
  id: string; judul: string; mapel: string; jenis: string; kelas: string[]; durasiMenit: number; mulai: string; selesai: string;
  pg: number; esai: number; peserta: number; kumpul: number; aktif: number; terkunci: number; adaPassword: boolean;
};

/** Card data for the exam lists (admin: all exams, guru: their own). */
export async function examCards(guruId?: string, now = new Date()): Promise<ExamCard[]> {
  const exams = await prisma.exam.findMany({
    where: guruId ? { guruId } : {},
    orderBy: { mulai: "desc" },
    include: { questions: { select: { jenis: true } }, attempts: { select: { status: true, terkunci: true, batasWaktu: true } } },
  });
  const siswa = await prisma.user.groupBy({ by: ["kelas"], where: { role: "SISWA" }, _count: true });
  const perKelas = new Map(siswa.map((s) => [s.kelas, s._count]));
  return exams.map((e) => {
    const st = e.attempts.map((a) => ({ ...a, status: statusEfektif(a, now) }));
    return {
      id: e.id, judul: e.judul, mapel: e.mapel, jenis: e.jenis, kelas: e.kelas, durasiMenit: e.durasiMenit,
      mulai: e.mulai.toISOString(), selesai: e.selesai.toISOString(),
      pg: e.questions.filter((q) => q.jenis === "PG").length, esai: e.questions.filter((q) => q.jenis === "ESAI").length,
      peserta: e.kelas.reduce((n, k) => n + (perKelas.get(k) ?? 0), 0),
      kumpul: st.filter((a) => a.status === "SELESAI").length,
      aktif: st.filter((a) => a.status === "BERJALAN").length,
      terkunci: st.filter((a) => a.status === "BERJALAN" && a.terkunci).length,
      adaPassword: !!(e.passwordMasuk && e.passwordKeluar),
    };
  });
}

/** Exams worth watching now: open by schedule, or with a student still working. */
export async function examsToWatch(now = new Date()) {
  return prisma.exam.findMany({
    where: { OR: [{ mulai: { lte: now }, selesai: { gte: now } }, { attempts: { some: whereBerjalan(now) } }] },
    orderBy: { mulai: "asc" },
  });
}
