"use client";

import { useActionState, useState } from "react";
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
  return (
    <form action={action} className="card space-y-4">
      {exam && <input type="hidden" name="id" value={exam.id} />}
      <input type="hidden" name="mulaiISO" value={toISO(mulai)} />
      <input type="hidden" name="selesaiISO" value={toISO(selesai)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">Judul</label><input className="input" name="judul" defaultValue={exam?.judul} placeholder="PTS Ganjil 2026" required /></div>
        <div><label className="label">Mapel</label><input className="input" name="mapel" defaultValue={exam?.mapel} placeholder="Matematika" required /></div>
        <div>
          <label className="label">Jenis</label>
          <select className="input" name="jenis" defaultValue={exam?.jenis ?? "PTS"}><option>PTS</option><option>PAS</option></select>
        </div>
        <div><label className="label">Durasi (menit)</label><input className="input" type="number" min={1} name="durasiMenit" defaultValue={exam?.durasiMenit ?? 90} required /></div>
        <div><label className="label">Jadwal mulai</label><input className="input" type="datetime-local" value={mulai} onChange={(e) => setMulai(e.target.value)} required /></div>
        <div><label className="label">Jadwal selesai</label><input className="input" type="datetime-local" value={selesai} onChange={(e) => setSelesai(e.target.value)} required /></div>
        <div><label className="label">Bobot PG</label><input className="input" type="number" min={0} max={100} name="bobotPG" value={bobotPG} onChange={(e) => setBobotPG(Number(e.target.value))} required /></div>
        <div><label className="label">Bobot esai</label><input className="input bg-slate-100" type="number" name="bobotEsai" value={100 - bobotPG} readOnly /></div>
      </div>
      <p className="text-xs text-slate-600">Total bobot selalu 100. Jika ujian tidak punya soal esai, PG otomatis bernilai 100 (dan sebaliknya).</p>
      <fieldset>
        <legend className="label">Kelas</legend>
        {kelasList.length === 0 && <p className="text-sm text-red-600">Belum ada data kelas. Admin perlu menambahkan siswa dulu.</p>}
        <div className="flex flex-wrap gap-3">
          {kelasList.map((k) => (
            <label key={k} className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
              <input type="checkbox" name="kelas" value={k} defaultChecked={exam?.kelas.includes(k)} /> {k}
            </label>
          ))}
        </div>
      </fieldset>
      {r && <p className={`text-sm ${r.ok ? "text-green-700" : "text-red-600"}`} role="status">{r.pesan}</p>}
      <button className="btn" disabled={pending}>{exam ? "Simpan" : "Buat ujian"}</button>
    </form>
  );
}
