import Link from "next/link";
import { daftarKelas, examLocked, requireExamOwner } from "@/lib/guru";
import ConfirmButton from "@/components/ConfirmButton";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import ExamForm from "../ExamForm";
import { hapusUjian } from "../actions";

export default async function EditUjianPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { exam } = await requireExamOwner(id);
  const [kelasList, locked] = await Promise.all([daftarKelas(), examLocked(id)]);
  return (
    <div style={{ maxWidth: 820 }}>
      <PageHead eyebrow={`${exam.jenis} · ${exam.mapel}`} title="Pengaturan ujian" sub={exam.judul}
        right={<div className="row"><Link className="btn sm" href={`/guru/ujian/${id}/soal`}><Icon name="file" size="sm" /> Kelola soal</Link><Link className="btn light sm" href="/guru"><Icon name="left" size="sm" /> Ujian saya</Link></div>} />
      <ExamForm
        kelasList={kelasList}
        exam={{
          id: exam.id, judul: exam.judul, mapel: exam.mapel, jenis: exam.jenis, kelas: exam.kelas, durasiMenit: exam.durasiMenit,
          bobotPG: exam.bobotPG, bobotEsai: exam.bobotEsai, mulai: exam.mulai.toISOString(), selesai: exam.selesai.toISOString(),
        }}
      />
      {!locked && (
        <form action={hapusUjian} className="panel"><div className="panel-h">
          <div><h2>Hapus ujian</h2><p>Hanya bisa selama belum ada siswa yang mulai mengerjakan.</p></div>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton className="btn red sm" title="Hapus ujian ini?" message="Ujian beserta semua soalnya dihapus permanen." okLabel="Hapus ujian">
            <Icon name="trash" size="sm" /> Hapus ujian
          </ConfirmButton>
        </div></form>
      )}
    </div>
  );
}
