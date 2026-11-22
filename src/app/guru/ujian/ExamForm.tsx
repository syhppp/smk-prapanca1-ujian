"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { toast } from "@/lib/ui";
import { simpanUjian } from "./actions";

type ExamValues = {
  id: string; judul: string; mapel: string; jenis: string; kelas: string[];
  durasiMenit: number; mulai: string; selesai: string; bobotPG: number; bobotEsai: number;
};

/** ISO → value for <input type="datetime-local"> in the viewer's timezone. */
const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const toISO = (local: string) => (local ? new Date(local).toISOString() : "");

export default function ExamForm({ exam, kelasList }: { exam?: ExamValues; kelasList: string[] }) {
  const [r, action, pending] = useActionState(simpanUjian, null);
  const [mulai, setMulai] = useState(toLocalInput(exam?.mulai));
  const [selesai, setSelesai] = useState(toLocalInput(exam?.selesai));
  const [bobotPG, setBobotPG] = useState(exam?.bobotPG ?? 70);
  useEffect(() => {
    if (r?.ok) toast(r.pesan);
  }, [r]);
  return (
    <form action={action} className="panel">
      <div className="panel-b">
        {exam && <input type="hidden" name="id" value={exam.id} />}
        <input type="hidden" name="mulaiISO" value={toISO(mulai)} />
        <input type="hidden" name="selesaiISO" value={toISO(selesai)} />
        <div className="fields">
          <div><label className="l" htmlFor="fj">Judul</label><input className="i" id="fj" name="judul" defaultValue={exam?.judul} placeholder="STS Ganjil 2026" required /></div>
          <div><label className="l" htmlFor="fm">Mapel</label><input className="i" id="fm" name="mapel" defaultValue={exam?.mapel} placeholder="Matematika" required /></div>
          <div><label className="l" htmlFor="fjn">Jenis</label><select className="i" id="fjn" name="jenis" defaultValue={exam?.jenis ?? "STS"}><option>STS</option><option>SAS</option></select></div>
          <div><label className="l" htmlFor="fd">Durasi (menit)</label><input className="i" id="fd" type="number" min={1} name="durasiMenit" defaultValue={exam?.durasiMenit ?? 90} required /></div>
          <div><label className="l" htmlFor="fs">Jadwal mulai</label><input className="i" id="fs" type="datetime-local" value={mulai} onChange={(e) => setMulai(e.target.value)} required /></div>
          <div><label className="l" htmlFor="fe">Jadwal selesai</label><input className="i" id="fe" type="datetime-local" value={selesai} onChange={(e) => setSelesai(e.target.value)} required /></div>
          <div><label className="l" htmlFor="bpg">Bobot PG</label><input className="i" id="bpg" type="number" min={0} max={100} name="bobotPG" value={bobotPG} onChange={(e) => setBobotPG(Number(e.target.value))} required /></div>
          <div><label className="l" htmlFor="bes">Bobot esai</label><input className="i" id="bes" type="number" name="bobotEsai" value={100 - bobotPG} readOnly style={{ background: "var(--bg)" }} /><p className="hint">Total selalu 100. Tanpa esai, PG otomatis bernilai 100.</p></div>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: "18px 0 0" }}>
          <legend className="l">Kelas peserta</legend>
          {kelasList.length === 0 && <p className="err">Belum ada data kelas. Admin perlu menambahkan siswa dulu.</p>}
          <div className="row">
            {kelasList.map((k) => (
              <label key={k} className="check"><input type="checkbox" name="kelas" value={k} defaultChecked={exam?.kelas.includes(k)} /> {k}</label>
            ))}
          </div>
        </fieldset>
        {r && !r.ok && <p className="err" role="alert">{r.pesan}</p>}
        <div className="row" style={{ marginTop: 18 }}>
          <button className="btn" disabled={pending}><Icon name="check" size="sm" /> {exam ? "Simpan" : "Buat ujian"}</button>
          <Link className="btn ghost" href="/guru">Batal</Link>
        </div>
      </div>
    </form>
  );
}
