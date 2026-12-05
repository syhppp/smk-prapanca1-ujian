import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { daftarKelas, mapelSaya } from "@/lib/guru";
import { bolehUbah, ukuranTeks } from "@/lib/materi";
import ConfirmButton from "@/components/ConfirmButton";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import MateriForm from "../MateriForm";
import { hapusBerkas, hapusMateri } from "../actions";

export default async function UbahMateri({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("GURU", "ADMIN");
  const { id } = await params;
  const m = await prisma.materi.findUnique({
    where: { id },
    include: { berkas: { select: { id: true, nama: true, ukuran: true }, orderBy: { nama: "asc" } } },
  });
  if (!m || !bolehUbah(user, m)) notFound();
  const [kelasList, mapel] = await Promise.all([daftarKelas(), mapelSaya(m.guruId)]);
  return (
    <div style={{ maxWidth: 820 }}>
      <PageHead eyebrow={`${m.mapel} · Kelas ${m.kelas.join(", ")}`} title={m.judul}
        right={<Link className="btn light sm" href="/guru/materi"><Icon name="left" size="sm" /> Materi</Link>} />
      {m.berkas.length > 0 && (
        <section className="panel">
          <div className="panel-h"><div><h2>File terunggah</h2><p>{m.berkas.length} file. Klik untuk membuka.</p></div></div>
          {m.berkas.map((b) => (
            <div key={b.id} className="list-row">
              <span className="tile"><Icon name="file" /></span>
              <a className="grow" href={`/api/materi/berkas/${b.id}`} target="_blank" rel="noopener"><b>{b.nama}</b><small>{ukuranTeks(b.ukuran)}</small></a>
              <form action={hapusBerkas}>
                <input type="hidden" name="id" value={b.id} />
                <ConfirmButton className="btn ghost sm danger" title="Hapus file ini?" message={`${b.nama} dihapus dari materi.`} okLabel="Hapus"><Icon name="trash" size="sm" /> Hapus</ConfirmButton>
              </form>
            </div>
          ))}
        </section>
      )}
      <MateriForm materi={{ id: m.id, judul: m.judul, mapel: m.mapel, kelas: m.kelas, isi: m.isi, tautan: m.tautan }} kelasList={kelasList} mapelList={mapel} />
      <form action={hapusMateri} className="panel" style={{ marginTop: 20 }}>
        <div className="panel-h">
          <div><h2>Hapus materi</h2><p>Materi beserta semua filenya dihapus permanen.</p></div>
          <input type="hidden" name="id" value={m.id} />
          <ConfirmButton className="btn red sm" title="Hapus materi ini?" message={`"${m.judul}" beserta semua filenya dihapus permanen.`} okLabel="Hapus materi"><Icon name="trash" size="sm" /> Hapus materi</ConfirmButton>
        </div>
      </form>
    </div>
  );
}
