"use client";

import { useActionState, useEffect, useState } from "react";
import type { Role } from "@prisma/client";
import Icon from "@/components/Icon";
import { toast } from "@/lib/ui";
import { tambahUser, ubahUser, uploadCsv, type ActionResult } from "./actions";

/** Only what the edit form needs — never the password hash. */
export type UserLite = { id: string; nama: string; username: string; role: Role; kelas: string | null };

function useResultToast(r: ActionResult) {
  useEffect(() => {
    if (r?.ok) toast(r.pesan.split("\n")[0]);
  }, [r]);
}
function Msg({ r }: { r: ActionResult }) {
  if (!r) return null;
  return <p className={r.ok ? "ok" : "err"} style={{ whiteSpace: "pre-wrap" }} role="status">{r.pesan}</p>;
}

export function UploadForm() {
  const [r, action, pending] = useActionState(uploadCsv, null);
  const [nama, setNama] = useState("");
  useResultToast(r);
  return (
    <form action={action} className="panel">
      <div className="panel-h"><div><h2>Unggah CSV pengguna</h2><p>Kolom <code>nama,username,password,peran,kelas</code></p></div></div>
      <div className="panel-b">
        <label className="file">
          <Icon name="upload" size="lg" />
          <b>{nama || "Pilih file CSV"}</b>
          <span>Pemisah koma atau titik koma · peran: siswa, guru, admin</span>
          <input type="file" name="file" accept=".csv,text/csv" required onChange={(e) => setNama(e.target.files?.[0]?.name ?? "")} />
        </label>
        <button className="btn" style={{ marginTop: 14 }} disabled={pending}><Icon name="upload" size="sm" /> {pending ? "Memproses…" : "Unggah"}</button>
        <Msg r={r} />
      </div>
    </form>
  );
}

function Fields({ u }: { u?: UserLite }) {
  const [role, setRole] = useState<Role>(u?.role ?? "SISWA");
  const id = u?.id ?? "baru";
  return (
    <div className="fields">
      <div><label className="l" htmlFor={`n-${id}`}>Nama</label><input className="i" id={`n-${id}`} name="nama" defaultValue={u?.nama} required /></div>
      <div><label className="l" htmlFor={`u-${id}`}>Username</label><input className="i" id={`u-${id}`} name="username" defaultValue={u?.username} disabled={!!u} required={!u} autoCapitalize="none" /></div>
      <div><label className="l" htmlFor={`p-${id}`}>{u ? "Password baru" : "Password"}</label><input className="i" id={`p-${id}`} name="password" required={!u} autoComplete="new-password" placeholder={u ? "Kosongkan jika tidak diganti" : ""} /></div>
      <div>
        <label className="l" htmlFor={`r-${id}`}>Peran</label>
        <select className="i" id={`r-${id}`} name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="SISWA">Siswa</option><option value="GURU">Guru</option><option value="ADMIN">Admin</option>
        </select>
      </div>
      <div><label className="l" htmlFor={`k-${id}`}>Kelas {role === "SISWA" ? "" : "(opsional)"}</label><input className="i" id={`k-${id}`} name="kelas" defaultValue={u?.kelas ?? ""} required={role === "SISWA"} placeholder="mis. X ULP-PHT" /></div>
    </div>
  );
}

export function TambahForm() {
  const [r, action, pending] = useActionState(tambahUser, null);
  useResultToast(r);
  return (
    <form action={action} className="panel">
      <div className="panel-h"><div><h2>Tambah satu pengguna</h2><p>Untuk guru baru atau siswa pindahan.</p></div></div>
      <div className="panel-b">
        <Fields />
        <button className="btn" style={{ marginTop: 14 }} disabled={pending}><Icon name="plus" size="sm" /> Tambah</button>
        {r && !r.ok && <Msg r={r} />}
      </div>
    </form>
  );
}

export function EditForm({ u }: { u: UserLite }) {
  const [r, action, pending] = useActionState(ubahUser, null);
  useResultToast(r);
  return (
    <form action={action} className="panel-b" style={{ background: "var(--bg)" }}>
      <input type="hidden" name="id" value={u.id} />
      <Fields u={u} />
      <button className="btn sm" style={{ marginTop: 12 }} disabled={pending}><Icon name="check" size="sm" /> Simpan</button>
      {r && !r.ok && <Msg r={r} />}
    </form>
  );
}
