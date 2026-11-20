import Link from "next/link";
import { daftarKelas, examLocked, requireExamOwner } from "@/lib/guru";
import ConfirmButton from "@/components/ConfirmButton";
import ExamForm from "../ExamForm";
import { hapusUjian } from "../actions";

export default async function EditUjianPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { exam } = await requireExamOwner(id);
  const [kelasList, locked] = await Promise.all([daftarKelas(), examLocked(id)]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Pengaturan: {exam.judul}</h1>
      <Link href={`/guru/ujian/${id}/soal`} className="text-blue-700 hover:underline">→ Kelola soal</Link>
      <ExamForm
        kelasList={kelasList}
        exam={{
          id: exam.id, judul: exam.judul, mapel: exam.mapel, jenis: exam.jenis, kelas: exam.kelas, durasiMenit: exam.durasiMenit,
          bobotPG: exam.bobotPG, bobotEsai: exam.bobotEsai, mulai: exam.mulai.toISOString(), selesai: exam.selesai.toISOString(),
        }}
      />
      {!locked && (
        <form action={hapusUjian}>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton className="btn-danger" message="Hapus ujian ini beserta semua soalnya?">Hapus ujian</ConfirmButton>
        </form>
      )}
    </div>
  );
}
