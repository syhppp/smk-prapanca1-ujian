"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { toast } from "@/lib/ui";
import { TERIMA_BERKAS } from "@/lib/materi";
import { simpanMateri } from "./actions";

type Nilai = { id: string; judul: string; mapel: string; kelas: string[]; isi: string; tautan: string[] };

/** Create/edit form. Files picked here are added on save; existing files are listed (and removed) on the edit page. */
export default function MateriForm({ materi, kelasList, mapelList }: { materi?: Nilai; kelasList: string[]; mapelList: string[] }) {
  const [r, action, pending] = useActionState(simpanMateri, null);
  const [, start] = useTransition();
  const [file, setFile] = useState<string[]>([]);
  const pilihFile = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!r?.ok) return;
    toast(r.pesan);
    setFile([]);
    if (pilihFile.current) pilihFile.current.value = ""; // files were saved; do not send them twice
  }, [r]);
  return (
    // submitted by hand: a form `action` is reset by React after every save, which would wipe the text on a validation error
    <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); start(() => action(data)); }}>
      {materi && <input type="hidden" name="id" value={materi.id} />}
      <section className="panel">
        <div className="panel-h"><h2>Tentang materi</h2></div>
        <div className="panel-b fields">
          <div><label className="l" htmlFor="mj">Judul</label><input className="i" id="mj" name="judul" defaultValue={materi?.judul} placeholder="Bab 1 · Sistem Bilangan" required /></div>
          <div>
            <label className="l" htmlFor="mm">Mapel</label>
            <input className="i" id="mm" name="mapel" list="mapel-list" defaultValue={materi?.mapel} placeholder="Matematika" required />
            <datalist id="mapel-list">{mapelList.map((m) => <option key={m} value={m} />)}</datalist>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Kelas</h2><p>Hanya siswa di kelas yang dipilih yang bisa membuka materi ini.</p></div></div>
        <div className="panel-b">
          {kelasList.length === 0 && <p className="err">Belum ada data kelas. Admin perlu menambahkan siswa dulu.</p>}
          <div className="row">
            {kelasList.map((k) => (
              <label key={k} className="check"><input type="checkbox" name="kelas" value={k} defaultChecked={materi?.kelas.includes(k)} /> {k}</label>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Isi materi</h2><p>Ringkasan, penjelasan, atau tugas untuk siswa.</p></div></div>
        <div className="panel-b">
          <textarea className="i" name="isi" defaultValue={materi?.isi} placeholder="Tulis materi di sini…" style={{ minHeight: 200 }} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Tautan</h2><p>Satu tautan per baris, misalnya Google Drive atau YouTube.</p></div></div>
        <div className="panel-b">
          <textarea className="i" name="tautan" defaultValue={materi?.tautan.join("\n")} placeholder={"https://youtu.be/…\nhttps://drive.google.com/…"} style={{ minHeight: 100 }} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Unggah file</h2><p>PDF, gambar, Word, PowerPoint, atau Excel. Total maksimal 4 MB sekali simpan.</p></div></div>
        <div className="panel-b">
          <label className="file">
            <Icon name="upload" size="lg" />
            <b>{file.length ? file.join(", ") : "Pilih file"}</b>
            <span>Bisa lebih dari satu file</span>
            <input ref={pilihFile} type="file" name="berkas" multiple accept={TERIMA_BERKAS} onChange={(e) => setFile([...(e.target.files ?? [])].map((f) => f.name))} />
          </label>
        </div>
      </section>

      <div className="formbar">
        {r && !r.ok ? <p className="err" role="alert">{r.pesan}</p> : <span className="mut">{materi ? "Perubahan berlaku setelah disimpan." : "Siswa bisa membuka materi setelah disimpan."}</span>}
        <span className="spacer" />
        <Link className="btn ghost" href="/guru/materi">Batal</Link>
        <button className="btn" disabled={pending}>{pending ? "Menyimpan…" : materi ? "Simpan" : "Simpan materi"}</button>
      </div>
    </form>
  );
}
