import type { Prisma, Role } from "@prisma/client";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import ConfirmButton from "@/components/ConfirmButton";
import { hapusUser } from "./actions";
import { EditForm, TambahForm, UploadForm } from "./forms";

// bcrypt for a large CSV can take a while on serverless (≈70 ms per row).
export const maxDuration = 60;

const ROLE_LABEL: Record<Role, string> = { ADMIN: "Admin", GURU: "Guru", SISWA: "Siswa" };

export default async function PenggunaPage({ searchParams }: { searchParams: Promise<{ q?: string; peran?: string; kelas?: string }> }) {
  const me = await requireRole("ADMIN");
  const { q = "", peran = "", kelas = "" } = await searchParams;
  const where: Prisma.UserWhereInput = {
    ...(q && { nama: { contains: q, mode: "insensitive" } }),
    ...(peran && { role: peran as Role }),
    ...(kelas && { kelas }),
  };
  const [users, kelasList] = await Promise.all([
    prisma.user.findMany({ where, orderBy: [{ role: "asc" }, { kelas: "asc" }, { nama: "asc" }], include: { _count: { select: { exams: true } } } }),
    prisma.user.findMany({ where: { role: "SISWA" }, distinct: ["kelas"], select: { kelas: true }, orderBy: { kelas: "asc" } }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Pengguna</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <UploadForm />
        <TambahForm />
      </div>

      <form className="flex flex-wrap gap-2">
        <input className="input max-w-xs" name="q" placeholder="Cari nama" defaultValue={q} />
        <select className="input max-w-[10rem]" name="peran" defaultValue={peran}>
          <option value="">Semua peran</option>
          <option value="SISWA">Siswa</option>
          <option value="GURU">Guru</option>
          <option value="ADMIN">Admin</option>
        </select>
        <select className="input max-w-[12rem]" name="kelas" defaultValue={kelas}>
          <option value="">Semua kelas</option>
          {kelasList.map((k) => <option key={k.kelas} value={k.kelas!}>{k.kelas}</option>)}
        </select>
        <button className="btn-light">Filter</button>
      </form>

      <p className="text-sm text-slate-600">{users.length} pengguna</p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="table">
          <thead>
            <tr><th>Nama</th><th>Username</th><th>Peran</th><th>Kelas</th><th></th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td colSpan={5} className="!p-0">
                  <details>
                    <summary className="grid cursor-pointer grid-cols-[2fr_1fr_1fr_1fr] gap-2 px-2 py-2">
                      <span>{u.nama}</span><span>{u.username}</span><span>{ROLE_LABEL[u.role]}</span><span>{u.kelas ?? "–"}</span>
                    </summary>
                    <EditForm u={u} />
                    {u.id !== me.id && u._count.exams === 0 && (
                      <form action={hapusUser} className="bg-slate-50 px-3 pb-3">
                        <input type="hidden" name="id" value={u.id} />
                        <ConfirmButton className="btn-danger" message={`Hapus ${u.nama}?`}>Hapus pengguna</ConfirmButton>
                      </form>
                    )}
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
