"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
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

/** Settings-style form in four groups with a floating save bar. Field names match simpanUjian. */
export default function ExamForm({ exam, kelasList }: { exam?: ExamValues; kelasList: string[] }) {
  const [r, action, pending] = useActionState(simpanUjian, null);
  const [mulai, setMulai] = useState(toLocalInput(exam?.mulai));
  const [selesai, setSelesai] = useState(toLocalInput(exam?.selesai));
  const [jenis, setJenis] = useState(exam?.jenis ?? "STS");
  const [bobotPG, setBobotPG] = useState(exam?.bobotPG ?? 70);
  useEffect(() => {
    if (r?.ok) toast(r.pesan);
  }, [r]);
  return (
    <form action={action}>
      {exam && <input type="hidden" name="id" value={exam.id} />}
      <input type="hidden" name="mulaiISO" value={toISO(mulai)} />
      <input type="hidden" name="selesaiISO" value={toISO(selesai)} />
      <input type="hidden" name="bobotEsai" value={100 - bobotPG} />

      <section className="panel">
        <div className="panel-h"><h2>Tentang ujian</h2></div>
        <div className="panel-b">
          <div className="fields">
            <div><label className="l" htmlFor="fj">Judul</label><input className="i" id="fj" name="judul" defaultValue={exam?.judul} placeholder="STS Ganjil 2026" required /></div>
            <div><label className="l" htmlFor="fm">Mapel</label><input className="i" id="fm" name="mapel" defaultValue={exam?.mapel} placeholder="Matematika" required /></div>
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: "16px 0 0" }}>
            <legend className="l">Jenis</legend>
            <div className="seg">
              {["STS", "SAS"].map((v) => (
                <label key={v} className={jenis === v ? "on" : ""}>
                  <input type="radio" name="jenis" value={v} checked={jenis === v} onChange={() => setJenis(v)} />{v}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Jadwal</h2><p>Siswa hanya bisa masuk di antara waktu mulai dan selesai.</p></div></div>
        <div className="panel-b fields">
          <div><label className="l" htmlFor="fs">Mulai</label><input className="i" id="fs" type="datetime-local" value={mulai} onChange={(e) => setMulai(e.target.value)} required /></div>
          <div><label className="l" htmlFor="fe">Selesai</label><input className="i" id="fe" type="datetime-local" value={selesai} onChange={(e) => setSelesai(e.target.value)} required /></div>
          <div><label className="l" htmlFor="fd">Durasi mengerjakan (menit)</label><input className="i" id="fd" type="number" min={1} name="durasiMenit" defaultValue={exam?.durasiMenit ?? 90} required /></div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Kelas peserta</h2><p>Pilih satu kelas atau lebih.</p></div></div>
        <div className="panel-b">
          {kelasList.length === 0 && <p className="err">Belum ada data kelas. Admin perlu menambahkan siswa dulu.</p>}
          <div className="row">
            {kelasList.map((k) => (
              <label key={k} className="check"><input type="checkbox" name="kelas" value={k} defaultChecked={exam?.kelas.includes(k)} /> {k}</label>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Penilaian</h2><p>Total selalu 100. Tanpa esai, pilihan ganda otomatis bernilai 100.</p></div></div>
        <div className="panel-b">
          <label className="weights" htmlFor="bpg">Pilihan ganda {bobotPG}<span>Esai {100 - bobotPG}</span></label>
          <input id="bpg" type="range" min={0} max={100} name="bobotPG" value={bobotPG} onChange={(e) => setBobotPG(Number(e.target.value))} />
        </div>
      </section>

      <div className="formbar">
        {r && !r.ok ? <p className="err" role="alert">{r.pesan}</p> : <span className="mut">{exam ? "Perubahan berlaku setelah disimpan." : "Setelah dibuat, lanjutkan dengan mengimpor soal."}</span>}
        <span className="spacer" />
        <Link className="btn ghost" href="/guru">Batal</Link>
        <button className="btn" disabled={pending}>{exam ? "Simpan" : "Buat ujian"}</button>
      </div>
    </form>
  );
}
