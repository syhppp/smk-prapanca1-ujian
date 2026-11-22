"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import LocalTime from "@/components/LocalTime";
import { ask, toast } from "@/lib/ui";
import type { ExamCard } from "@/lib/pantau";
import { bukaUjian, tutupUjian } from "@/app/admin/ujian/[id]/actions";
import { hapusUjianPermanen } from "@/app/guru/ujian/actions";

function status(e: ExamCard) {
  const now = Date.now();
  if (now < Date.parse(e.mulai)) return { k: "jadwal", l: "Terjadwal", c: "p-blue" };
  if (now > Date.parse(e.selesai)) return { k: "tutup", l: "Ditutup", c: "p-gray" };
  return { k: "buka", l: "Dibuka", c: "p-green" };
}

/** Exam cards with STS/SAS tabs and search. Admin gets Pantau + Buka/Tutup; guru gets Pengaturan + Kelola soal. */
export default function ExamGrid({ exams, admin }: { exams: ExamCard[]; admin: boolean }) {
  const router = useRouter();
  const [tab, setTab] = useState("");
  const [cari, setCari] = useState("");
  const shown = exams.filter((e) => (!tab || e.jenis === tab) && (!cari || `${e.judul} ${e.mapel} ${e.kelas.join(" ")}`.toLowerCase().includes(cari)));

  async function tutup(e: ExamCard) {
    if (!(await ask("Tutup ujian sekarang?", "Siswa tidak bisa memulai lagi. Siswa yang sedang mengerjakan dikumpulkan otomatis dengan jawaban yang sudah tersimpan.", "Tutup ujian", true))) return;
    await tutupUjian(e.id);
    toast("Ujian ditutup");
    router.refresh();
  }
  async function buka(e: ExamCard) {
    if (!(await ask("Buka ujian sekarang?", `Siswa ${e.kelas.join(", ")} bisa langsung masuk dengan Password Masuk selama ${e.durasiMenit + 30} menit ke depan.`, "Buka ujian"))) return;
    const r = await bukaUjian(e.id);
    if (!r.ok) return toast(r.pesan ?? "Gagal membuka ujian", "err");
    toast("Ujian dibuka");
    router.refresh();
  }

  async function hapus(e: ExamCard) {
    const ada = e.peserta > 0 && e.kumpul + e.aktif > 0;
    const msg = ada
      ? `"${e.judul}" beserta soal, jawaban, nilai, dan catatan pelanggaran siswa dihapus permanen. Unduh Excel dulu bila hasilnya masih dibutuhkan.`
      : `"${e.judul}" beserta semua soalnya dihapus permanen.`;
    if (!(await ask("Hapus ujian ini?", msg, "Hapus ujian", true))) return;
    const r = await hapusUjianPermanen(e.id);
    if (!r.ok) return toast(r.pesan ?? "Gagal menghapus ujian", "err");
    toast("Ujian dihapus");
    router.refresh();
  }

  return (
    <section className="panel">
      <div className="panel-h">
        <div className="seg" role="tablist">
          {[["", "Semua ujian"], ["STS", "STS"], ["SAS", "SAS"]].map(([v, l]) => (
            <button key={v} role="tab" aria-selected={tab === v} className={tab === v ? "on" : ""} onClick={() => setTab(v)}>
              {l} <span className="c">{exams.filter((e) => !v || e.jenis === v).length}</span>
            </button>
          ))}
        </div>
        <div className="toolbar" style={{ margin: 0 }}>
          <div className="search"><Icon name="search" size="sm" /><input className="i" type="search" placeholder="Cari ujian, mapel, atau kelas…" aria-label="Cari ujian" value={cari} onChange={(e) => setCari(e.target.value.trim().toLowerCase())} /></div>
        </div>
      </div>
      <div className="egrid">
        {shown.map((e) => {
          const s = status(e);
          const pct = e.peserta ? Math.round((e.kumpul / e.peserta) * 100) : 0;
          return (
            <article key={e.id} className="ecard">
              <div className="top"><span className={`tile ${e.jenis === "SAS" ? "orange" : ""}`}><Icon name="book" /></span><span className={`pill ${s.c}`}>{s.l}</span></div>
              <div><span className="sub2">{e.jenis} · {e.mapel}</span><h3>{e.judul}</h3></div>
              <div className="meta-row" style={{ margin: 0 }}>
                <span><Icon name="users" size="sm" /> {e.kelas.join(", ")}</span>
                <span><Icon name="clock" size="sm" /> {e.durasiMenit} menit</span>
                <span><Icon name="file" size="sm" /> {e.pg} PG · {e.esai} esai</span>
              </div>
              <div className="meta-row" style={{ margin: 0 }}><span><Icon name="cal" size="sm" /> <LocalTime iso={e.mulai} /> – <LocalTime iso={e.selesai} /></span></div>
              <div>
                <div className="bar-l"><span>Peserta selesai</span><b>{e.kumpul}/{e.peserta}{e.aktif > 0 && ` · ${e.aktif} mengerjakan`}</b></div>
                <div className="bar"><i style={{ width: `${pct}%` }} /></div>
              </div>
              {(!e.pg && !e.esai) || !e.adaPassword || e.terkunci > 0 ? (
                <div className="chipsum">
                  {!e.pg && !e.esai && <span className="pill p-red">Belum ada soal</span>}
                  {!e.adaPassword && (admin
                    ? <Link className="pill p-amber" href={`/admin/ujian/${e.id}#password`}>Password belum diatur</Link>
                    : <span className="pill p-amber">Menunggu password admin</span>)}
                  {e.terkunci > 0 && <span className="pill p-red">{e.terkunci} terkunci</span>}
                </div>
              ) : null}
              <div className="row" style={{ gap: 6 }}>
                <Link className="btn ghost sm" href={`/guru/ujian/${e.id}/koreksi`}><Icon name="check" size="sm" /> Koreksi esai</Link>
                <a className="btn ghost sm" href={`/guru/ujian/${e.id}/export`}><Icon name="download" size="sm" /> Excel</a>
                {admin && <Link className="btn ghost sm" href={`/admin/ujian/${e.id}#password`}><Icon name="key" size="sm" /> Password</Link>}
                {s.k !== "buka" && <button className="btn ghost sm" style={{ color: "var(--danger)", marginLeft: "auto" }} onClick={() => hapus(e)}><Icon name="trash" size="sm" /> Hapus</button>}
              </div>
              <div className="acts">
                {admin ? (
                  <>
                    <Link className="btn light sm" href={`/admin/ujian/${e.id}`}><Icon name="radio" size="sm" /> Pantau</Link>
                    {s.k === "buka"
                      ? <button className="btn red sm" onClick={() => tutup(e)}><Icon name="power" size="sm" /> Tutup ujian</button>
                      : <button className="btn sm" onClick={() => buka(e)}><Icon name="play" size="sm" /> Buka ujian</button>}
                  </>
                ) : (
                  <>
                    <Link className="btn light sm" href={`/guru/ujian/${e.id}`}><Icon name="edit" size="sm" /> Pengaturan</Link>
                    <Link className="btn sm" href={`/guru/ujian/${e.id}/soal`}><Icon name="file" size="sm" /> Kelola soal</Link>
                  </>
                )}
              </div>
            </article>
          );
        })}
        {!shown.length && (
          <div style={{ gridColumn: "1/-1" }} className="empty"><div className="tile"><Icon name="clip" /></div>
            {exams.length ? "Tidak ada ujian yang cocok." : admin ? "Belum ada ujian. Ujian dibuat oleh guru." : "Belum ada ujian. Klik Buat ujian untuk memulai."}</div>
        )}
      </div>
    </section>
  );
}
