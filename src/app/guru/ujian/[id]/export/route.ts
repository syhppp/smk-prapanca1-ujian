import ExcelJS from "exceljs";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hitungNilai } from "@/lib/score";
import { statusEfektif, terindikasi } from "@/lib/attempt";

const STATUS = { BERJALAN: "Sedang mengerjakan", SELESAI: "Selesai", DIPUTUS: "Diputus" } as const;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!user || !exam || !(user.role === "ADMIN" || (user.role === "GURU" && exam.guruId === user.id)))
    return new Response("Tidak diizinkan", { status: 403 });

  const [questions, students, attempts, violations] = await Promise.all([
    prisma.question.findMany({ where: { examId: id }, select: { id: true, jenis: true, kunci: true } }),
    prisma.user.findMany({ where: { role: "SISWA", kelas: { in: exam.kelas } }, orderBy: [{ kelas: "asc" }, { nama: "asc" }] }),
    prisma.attempt.findMany({ where: { examId: id }, include: { answers: true } }),
    prisma.violation.groupBy({ by: ["attemptId"], where: { examId: id, mengunci: true }, _count: true }),
  ]);
  const vCount = new Map(violations.map((v) => [v.attemptId, v._count]));

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Nilai");
  ws.columns = [
    { header: "No", key: "no", width: 5 },
    { header: "Nama", key: "nama", width: 32 },
    { header: "Username", key: "username", width: 16 },
    { header: "Kelas", key: "kelas", width: 12 },
    { header: "Status", key: "status", width: 18 },
    { header: "PG Benar/Jumlah", key: "pg", width: 16 },
    { header: "Nilai PG", key: "nilaiPG", width: 10 },
    { header: "Esai Benar/Jumlah", key: "esai", width: 17 },
    { header: "Nilai Esai", key: "nilaiEsai", width: 10 },
    { header: "Nilai Akhir", key: "nilaiAkhir", width: 11 },
    { header: "Jumlah Pelanggaran", key: "pelanggaran", width: 18 },
    { header: "Terindikasi", key: "terindikasi", width: 12 },
    { header: "Keterangan", key: "ket", width: 30 },
  ];
  ws.getRow(1).font = { bold: true };

  const now = new Date();
  students.forEach((s, i) => {
    const a = attempts.find((x) => x.userId === s.id);
    const base = { no: i + 1, nama: s.nama, username: s.username, kelas: s.kelas };
    if (!a) return void ws.addRow({ ...base, status: "Tidak ikut" });
    const st = statusEfektif(a, now);
    const n = hitungNilai({ bobotPG: exam.bobotPG, bobotEsai: exam.bobotEsai, questions, answers: a.answers, diputus: st === "DIPUTUS" });
    const jml = vCount.get(a.id) ?? 0;
    ws.addRow({
      ...base,
      status: STATUS[st],
      pg: `${n.benarPG}/${n.jumlahPG}`,
      nilaiPG: n.nilaiPG,
      esai: `${n.benarEsai}/${n.jumlahEsai}`,
      nilaiEsai: n.nilaiEsai,
      nilaiAkhir: n.nilaiAkhir,
      pelanggaran: jml,
      terindikasi: terindikasi(jml, exam.ambangPelanggaran) ? "Ya" : "Tidak",
      ket: [st === "BERJALAN" && "masih mengerjakan", n.esaiBelumLengkap && "esai belum dikoreksi lengkap"].filter(Boolean).join("; "),
    });
  });

  const safe = (s: string) => s.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "");
  const file = `nilai-${safe(exam.mapel)}-${exam.jenis}-${now.toISOString().slice(0, 10)}.xlsx`;
  return new Response(await wb.xlsx.writeBuffer(), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "no-store",
    },
  });
}
