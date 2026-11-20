import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import MonitorClient from "./MonitorClient";
import PengaturanForm from "./PengaturanForm";

export default async function AdminUjianDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("ADMIN");
  const { id } = await params;
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam) notFound();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">{exam.mapel} · {exam.jenis} · {exam.judul}</h1>
        <p className="text-sm text-slate-600">Kelas {exam.kelas.join(", ")} · {exam.durasiMenit} menit</p>
        <Link href="/admin/ujian" className="text-sm text-blue-700 hover:underline">← Semua ujian</Link>
      </div>
      <PengaturanForm
        id={exam.id}
        passwordMasuk={exam.passwordMasuk}
        passwordKeluar={exam.passwordKeluar}
        ambangPelanggaran={exam.ambangPelanggaran}
      />
      <MonitorClient examId={exam.id} ambang={exam.ambangPelanggaran} />
    </div>
  );
}
