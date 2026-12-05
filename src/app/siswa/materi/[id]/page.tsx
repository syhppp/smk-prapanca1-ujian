import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { bolehLihat, bukaLangsung, ukuranTeks } from "@/lib/materi";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import SiswaTop from "@/components/SiswaTop";

const tgl = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

export default async function BacaMateri({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("SISWA");
  const { id } = await params;
  const m = await prisma.materi.findUnique({
    where: { id },
    include: { guru: { select: { nama: true } }, berkas: { select: { id: true, nama: true, mime: true, ukuran: true }, orderBy: { nama: "asc" } } },
  });
  // another class's material looks the same as a missing one
  if (!m || !bolehLihat(user, m)) notFound();
  return (
    <>
      <SiswaTop user={user} aktif="materi" />
      <main className="narrow" style={{ maxWidth: 760 }}>
        <Link href="/siswa/materi" className="btn ghost sm"><Icon name="left" size="sm" /> Semua materi</Link>
        <PageHead eyebrow={m.mapel} title={m.judul} sub={`${m.guru.nama} · diperbarui ${tgl(m.diubah)}`} />
        {m.isi.trim() && <article className="card materi-isi">{m.isi}</article>}
        {m.berkas.length > 0 && (
          <section className="panel">
            <div className="panel-h"><h2>File</h2></div>
            {m.berkas.map((b) => (
              <a key={b.id} className="list-row" href={`/api/materi/berkas/${b.id}`} target="_blank" rel="noopener">
                <span className="tile"><Icon name={bukaLangsung(b.mime) ? "eye" : "download"} /></span>
                <div className="grow"><b>{b.nama}</b><small>{ukuranTeks(b.ukuran)} · {bukaLangsung(b.mime) ? "buka" : "unduh"}</small></div>
              </a>
            ))}
          </section>
        )}
        {m.tautan.length > 0 && (
          <section className="panel">
            <div className="panel-h"><h2>Tautan</h2></div>
            {m.tautan.map((t) => (
              <a key={t} className="list-row" href={t} target="_blank" rel="noopener noreferrer">
                <span className="tile"><Icon name="link" /></span>
                <div className="grow"><b>{new URL(t).hostname.replace(/^www\./, "")}</b><small className="materi-url">{t}</small></div>
              </a>
            ))}
          </section>
        )}
        {!m.isi.trim() && !m.berkas.length && !m.tautan.length && <div className="card"><div className="empty">Materi ini belum berisi apa pun.</div></div>}
      </main>
    </>
  );
}
