import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";

export const dynamic = "force-dynamic";

const tgl = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

/** Guru: own materials; admin: every guru's. Grouped by subject. */
export default async function MateriGuru() {
  const user = await requireRole("GURU", "ADMIN");
  const materi = await prisma.materi.findMany({
    where: user.role === "GURU" ? { guruId: user.id } : {},
    orderBy: [{ mapel: "asc" }, { diubah: "desc" }],
    select: { id: true, judul: true, mapel: true, kelas: true, tautan: true, diubah: true, guru: { select: { nama: true } }, _count: { select: { berkas: true } } },
  });
  const mapel = [...new Set(materi.map((m) => m.mapel))];
  return (
    <>
      <PageHead title="Materi" sub={user.role === "ADMIN" ? "Materi e-learning dari semua guru." : "Materi e-learning untuk kelas yang Anda ajar."}
        right={<Link className="btn" href="/guru/materi/baru"><Icon name="plus" size="sm" /> Buat materi</Link>} />
      {mapel.map((mp) => (
        <section key={mp} className="group">
          <h2 className="group-h">{mp} <span className="n">{materi.filter((m) => m.mapel === mp).length}</span></h2>
          <div className="inset">
            {materi.filter((m) => m.mapel === mp).map((m) => (
              <Link key={m.id} href={`/guru/materi/${m.id}`} className="list-row">
                <span className="tile"><Icon name="book" /></span>
                <div className="grow">
                  <b>{m.judul}</b>
                  <small>Kelas {m.kelas.join(", ")} · {m._count.berkas} file · {m.tautan.length} tautan · diubah {tgl(m.diubah)}{user.role === "ADMIN" ? ` · ${m.guru.nama}` : ""}</small>
                </div>
                <Icon name="right" size="sm" />
              </Link>
            ))}
          </div>
        </section>
      ))}
      {!materi.length && <div className="panel"><div className="empty"><div className="tile"><Icon name="book" /></div>Belum ada materi. Pilih Buat materi untuk memulai.</div></div>}
    </>
  );
}
