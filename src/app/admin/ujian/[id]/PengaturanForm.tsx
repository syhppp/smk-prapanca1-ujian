"use client";

import { useActionState, useEffect } from "react";
import Icon from "@/components/Icon";
import { toast } from "@/lib/ui";
import { simpanPengaturan } from "./actions";

export default function PengaturanForm(p: { id: string; passwordMasuk: string; passwordKeluar: string; ambangPelanggaran: number }) {
  const [r, action, pending] = useActionState(simpanPengaturan, null);
  useEffect(() => {
    if (r?.ok) toast(r.pesan);
  }, [r]);
  return (
    <form id="password" action={action} className="panel" style={{ scrollMarginTop: 80 }}>
      <div className="panel-h">
        <div className="row">
          <span className="tile" style={{ width: 40, height: 40 }}><Icon name="key" /></span>
          <div><h2>Password &amp; ambang pelanggaran</h2><p>Password Keluar boleh diganti kapan saja — langsung berlaku untuk semua siswa.</p></div>
        </div>
      </div>
      <div className="panel-b">
        <input type="hidden" name="id" value={p.id} />
        <div className="fields">
          <div><label className="l" htmlFor="pm">Password Masuk</label><input id="pm" className="i" style={{ fontFamily: "ui-monospace, monospace" }} name="passwordMasuk" defaultValue={p.passwordMasuk} autoComplete="off" required /></div>
          <div><label className="l" htmlFor="pk">Password Keluar</label><input id="pk" className="i" style={{ fontFamily: "ui-monospace, monospace" }} name="passwordKeluar" defaultValue={p.passwordKeluar} autoComplete="off" required /></div>
          <div><label className="l" htmlFor="am">Ambang pelanggaran</label><input id="am" className="i" type="number" min={0} name="ambangPelanggaran" defaultValue={p.ambangPelanggaran} required /><p className="hint">0 = tidak menandai. Siswa ditandai merah, tidak diputus otomatis.</p></div>
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn" disabled={pending}><Icon name="check" size="sm" /> Simpan</button>
          {r && !r.ok && <p className="err" role="alert" style={{ margin: 0 }}>{r.pesan}</p>}
        </div>
      </div>
    </form>
  );
}
