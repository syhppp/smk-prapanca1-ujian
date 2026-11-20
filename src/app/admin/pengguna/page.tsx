import Link from "next/link";
import type { Prisma, Role } from "@prisma/client";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import ConfirmButton from "@/components/ConfirmButton";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import { hapusUser } from "./actions";
import { EditForm, TambahForm, UploadForm } from "./forms";

// bcrypt for a large CSV can take a while on serverless (≈70 ms per row).
export const maxDuration = 60;

const ROLE_LABEL: Record<Role, string> = { ADMIN: "Admin", GURU: "Guru", SISWA: "Siswa" };
const ROLE_PILL: Record<Role, string> = { ADMIN: "p-green", GURU: "p-orange", SISWA: "p-blue" };
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export default async function PenggunaPage({ searchParams }: { searchParams: Promise<{ q?: string; peran?: string; kelas?: string }> }) {
  const me = await requireRole("ADMIN");
  const { q = "", peran = "", kelas = "" } = await searchParams;
  const where: Prisma.UserWhereInput = {
    ...(q && { OR: [{ nama: { contains: q, mode: "insensitive" } }, { username: { contains: q.toLowerCase() } }] }),
    ...(peran && { role: peran as Role }),
    ...(kelas && { kelas }),
  };
  const [users, kelasList, counts] = await Promise.all([
    prisma.user.findMany({
      where, orderBy: [{ role: "asc" }, { kelas: "asc" }, { nama: "asc" }],
      select: { id: true, nama: true, username: true, role: true, kelas: true, _count: { select: { exams: true } } },
    }),
    prisma.user.findMany({ where: { role: "SISWA" }, distinct: ["kelas"], select: { kelas: true }, orderBy: { kelas: "asc" } }),
    prisma.user.groupBy({ by: ["role"], _count: true }),
  ]);
  const cnt = (r: Role) => counts.find((c) => c.role === r)?._count ?? 0;
  const href = (p: string) => `?${new URLSearchParams({ ...(q && { q }), ...(p && { peran: p }), ...(kelas && { kelas }) })}`;

  return (
    <>
      <PageHead eyebrow="Pusat asesmen" title="Pengguna" sub="Tambah akun siswa dan guru sekaligus dari file CSV, atau satu per satu." />
      <div className="kpis">
        <div className="kpi"><span className="t">Siswa</span><span className="k"><Icon name="users" /></span><span className="n">{cnt("SISWA")}</span><span className="d">{kelasList.length} kelas</span></div>
        <div className="kpi"><span className="t">Guru</span><span className="k"><Icon name="book" /></span><span className="n">{cnt("GURU")}</span><span className="d">Pembuat soal</span></div>
        <div className="kpi"><span className="t">Admin</span><span className="k"><Icon name="shield" /></span><span className="n">{cnt("ADMIN")}</span><span className="d">Pengelola &amp; pengawas</span></div>
      </div>
      <div className="grid2"><UploadForm /><TambahForm /></div>

      <section className="panel">
        <div className="panel-h">
          <nav className="seg" aria-label="Saring peran">
            {[["", "Semua"], ["SISWA", "Siswa"], ["GURU", "Guru"], ["ADMIN", "Admin"]].map(([v, l]) => (
              <Link key={v} href={href(v)} className={peran === v ? "on" : ""} aria-current={peran === v ? "page" : undefined}>{l}</Link>
            ))}
          </nav>
          <form className="toolbar" style={{ margin: 0 }}>
            {peran && <input type="hidden" name="peran" value={peran} />}
            <select className="i mini" name="kelas" defaultValue={kelas} aria-label="Saring kelas">
              <option value="">Semua kelas</option>
              {kelasList.map((k) => <option key={k.kelas} value={k.kelas!}>{k.kelas}</option>)}
            </select>
            <div className="search"><Icon name="search" size="sm" /><input className="i" type="search" name="q" defaultValue={q} placeholder="Cari nama atau username…" aria-label="Cari pengguna" /></div>
            <button className="btn light sm">Terapkan</button>
          </form>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Nama</th><th>Peran</th><th>Kelas</th><th style={{ textAlign: "right" }}>{users.length} pengguna</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td colSpan={4} style={{ padding: 0 }}>
                    <details>
                      <summary className="urow">
                        <span className="person"><span className="avatar">{initials(u.nama)}</span><span><b>{u.nama}</b><span>{u.username}</span></span></span>
                        <span><span className={`pill plain ${ROLE_PILL[u.role]}`}>{ROLE_LABEL[u.role]}</span></span>
                        <span>{u.kelas ?? "–"}</span>
                        <span className="btn ghost sm"><Icon name="edit" size="sm" /> Ubah</span>
                      </summary>
                      <EditForm u={{ id: u.id, nama: u.nama, username: u.username, role: u.role, kelas: u.kelas }} />
                      {u.id !== me.id && u._count.exams === 0 && (
                        <form action={hapusUser} className="panel-b" style={{ background: "var(--bg)", paddingTop: 0 }}>
                          <input type="hidden" name="id" value={u.id} />
                          <ConfirmButton className="btn ghost sm" title="Hapus pengguna?" message={`${u.nama} tidak bisa login lagi.`} okLabel="Hapus">
                            <Icon name="trash" size="sm" /> Hapus pengguna
                          </ConfirmButton>
                        </form>
                      )}
                    </details>
                  </td>
                </tr>
              ))}
              {!users.length && <tr><td colSpan={4}><div className="empty"><div className="tile"><Icon name="users" /></div>Tidak ada pengguna yang cocok.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
