import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import SiswaTop from "@/components/SiswaTop";

export const dynamic = "force-dynamic";

const tgl = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

/** Materials for the student's own class only, grouped by subject, newest first; ?mapel= narrows to one subject. */
export default async function MateriSiswa({ searchParams }: { searchParams: Promise<{ mapel?: string }> }) {
  const user = await requireRole("SISWA");
  const { mapel = "" } = await searchParams;
  const semua = await prisma.materi.findMany({
    where: { kelas: { has: user.kelas ?? "" } },
    orderBy: [{ mapel: "asc" }, { diubah: "desc" }],
    select: { id: true, judul: true, mapel: true, tautan: true, diubah: true, guru: { select: { nama: true } }, _count: { select: { berkas: true } } },
  });
  const daftarMapel = [...new Set(semua.map((m) => m.mapel))];
  const tampil = semua.filter((m) => !mapel || m.mapel === mapel);
  return (
    <>
      <SiswaTop user={user} aktif="materi" />
      <main className="narrow" style={{ maxWidth: 760 }}>
        <PageHead eyebrow={`Kelas ${user.kelas ?? "-"}`} title="Materi" sub="Materi pelajaran dari guru untuk kelasmu." />
        {daftarMapel.length > 1 && (
          <nav className="seg" aria-label="Saring mapel" style={{ marginBottom: 18 }}>
            <Link href="/siswa/materi" className={!mapel ? "on" : ""}>Semua</Link>
            {daftarMapel.map((mp) => <Link key={mp} href={`?mapel=${encodeURIComponent(mp)}`} className={mapel === mp ? "on" : ""}>{mp}</Link>)}
          </nav>
        )}
        {[...new Set(tampil.map((m) => m.mapel))].map((mp) => (
          <section key={mp} className="group">
            <h2 className="group-h">{mp} <span className="n">{tampil.filter((m) => m.mapel === mp).length}</span></h2>
            <div className="inset">
              {tampil.filter((m) => m.mapel === mp).map((m) => (
                <Link key={m.id} href={`/siswa/materi/${m.id}`} className="list-row">
                  <span className="tile"><Icon name="book" /></span>
                  <div className="grow"><b>{m.judul}</b><small>{m.guru.nama} · {tgl(m.diubah)} · {m._count.berkas} file · {m.tautan.length} tautan</small></div>
                  <Icon name="right" size="sm" />
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!tampil.length && <div className="card"><div className="empty"><div className="tile"><Icon name="book" /></div>Belum ada materi untuk kelasmu.</div></div>}
      </main>
    </>
  );
}
