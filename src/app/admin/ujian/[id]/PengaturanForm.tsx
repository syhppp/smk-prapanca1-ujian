"use client";

import { useActionState } from "react";
import { simpanPengaturan } from "./actions";

export default function PengaturanForm(p: { id: string; passwordMasuk: string; passwordKeluar: string; ambangPelanggaran: number }) {
  const [r, action, pending] = useActionState(simpanPengaturan, null);
  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">Password &amp; ambang pelanggaran</h2>
      <input type="hidden" name="id" value={p.id} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="pm">Password Masuk</label>
          <input id="pm" className="input font-mono" name="passwordMasuk" defaultValue={p.passwordMasuk} autoComplete="off" required />
        </div>
        <div>
          <label className="label" htmlFor="pk">Password Keluar</label>
          <input id="pk" className="input font-mono" name="passwordKeluar" defaultValue={p.passwordKeluar} autoComplete="off" required />
        </div>
        <div>
          <label className="label" htmlFor="am">Ambang pelanggaran (0 = mati)</label>
          <input id="am" className="input" type="number" min={0} name="ambangPelanggaran" defaultValue={p.ambangPelanggaran} required />
        </div>
      </div>
      <p className="text-xs text-slate-600">Password Keluar boleh diganti kapan saja; yang baru langsung berlaku untuk semua siswa. Siswa yang mencapai ambang ditandai merah, tidak diputus otomatis.</p>
      {r && <p className={`text-sm ${r.ok ? "text-green-700" : "text-red-600"}`} role="status">{r.pesan}</p>}
      <button className="btn" disabled={pending}>Simpan</button>
    </form>
  );
}
