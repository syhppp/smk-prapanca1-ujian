"use client";

import { useActionState, useState } from "react";
import type { User } from "@prisma/client";
import { tambahUser, ubahUser, uploadCsv, type ActionResult } from "./actions";

function Msg({ r }: { r: ActionResult }) {
  if (!r) return null;
  return <p className={`whitespace-pre-wrap text-sm ${r.ok ? "text-green-700" : "text-red-600"}`} role="status">{r.pesan}</p>;
}

export function UploadForm() {
  const [r, action, pending] = useActionState(uploadCsv, null);
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">Unggah CSV pengguna</h2>
      <p className="text-sm text-slate-600">
        Kolom: <code>nama,username,password,peran,kelas</code>. Peran: siswa, guru, atau admin. Kelas wajib untuk siswa. Pemisah koma atau titik koma.
      </p>
      <input type="file" name="file" accept=".csv,text/csv" className="block w-full text-sm" required />
      <button className="btn" disabled={pending}>{pending ? "Memproses…" : "Unggah"}</button>
      <Msg r={r} />
    </form>
  );
}

function Fields({ u }: { u?: User }) {
  const [role, setRole] = useState(u?.role ?? "SISWA");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="label">Nama</label>
        <input className="input" name="nama" defaultValue={u?.nama} required />
      </div>
      <div>
        <label className="label">Username</label>
        <input className="input" name="username" defaultValue={u?.username} disabled={!!u} required={!u} autoCapitalize="none" />
      </div>
      <div>
        <label className="label">{u ? "Password baru (kosongkan jika tidak diganti)" : "Password"}</label>
        <input className="input" name="password" required={!u} autoComplete="new-password" />
      </div>
      <div>
        <label className="label">Peran</label>
        <select className="input" name="role" value={role} onChange={(e) => setRole(e.target.value as User["role"])}>
          <option value="SISWA">Siswa</option>
          <option value="GURU">Guru</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>
      <div>
        <label className="label">Kelas {role === "SISWA" ? "" : "(opsional)"}</label>
        <input className="input" name="kelas" defaultValue={u?.kelas ?? ""} required={role === "SISWA"} />
      </div>
    </div>
  );
}

export function TambahForm() {
  const [r, action, pending] = useActionState(tambahUser, null);
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">Tambah satu pengguna</h2>
      <Fields />
      <button className="btn" disabled={pending}>Tambah</button>
      <Msg r={r} />
    </form>
  );
}

export function EditForm({ u }: { u: User }) {
  const [r, action, pending] = useActionState(ubahUser, null);
  return (
    <form action={action} className="space-y-3 bg-slate-50 p-3">
      <input type="hidden" name="id" value={u.id} />
      <Fields u={u} />
      <button className="btn" disabled={pending}>Simpan</button>
      <Msg r={r} />
    </form>
  );
}
