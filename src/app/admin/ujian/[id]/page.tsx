import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import Icon from "@/components/Icon";
import LocalTime from "@/components/LocalTime";
import PageHead from "@/components/PageHead";
import PantauClient from "@/components/PantauClient";
import PengaturanForm from "./PengaturanForm";

export default async function AdminUjianDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("ADMIN");
  const { id } = await params;
  const exam = await prisma.exam.findUnique({ where: { id }, include: { _count: { select: { questions: true } } } });
  if (!exam) notFound();
  return (
    <>
      <PageHead
        eyebrow={`${exam.jenis} · Kelas ${exam.kelas.join(", ")}`}
        title={`${exam.mapel} · ${exam.judul}`}
        sub={<>{exam._count.questions} soal · {exam.durasiMenit} menit · <LocalTime iso={exam.mulai.toISOString()} /> – <LocalTime iso={exam.selesai.toISOString()} /></>}
        right={
          <div className="row">
            <a className="btn light sm" href={`/guru/ujian/${exam.id}/export`}><Icon name="download" size="sm" /> Unduh nilai</a>
            <Link className="btn light sm" href="/admin/ujian"><Icon name="left" size="sm" /> Daftar ujian</Link>
          </div>
        }
      />
      <div className="split">
        <div><PantauClient examId={exam.id} /></div>
        {/* settings ride alongside the live table on wide screens and come first on phones */}
        <aside className="side-col first">
          <PengaturanForm id={exam.id} passwordMasuk={exam.passwordMasuk} passwordKeluar={exam.passwordKeluar} ambangPelanggaran={exam.ambangPelanggaran} />
        </aside>
      </div>
    </>
  );
}
