"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { StudentQuestion } from "@/lib/exam-access";
import { kumpulkan } from "@/lib/kumpulkan";
import { MAKS_ESAI } from "@/lib/attempt";
import Icon from "@/components/Icon";
import { toast } from "@/lib/ui";
import { useAutosave } from "./useAutosave";
import { useKamera } from "./useKamera";
import { useLockMode } from "./useLockMode";

type Fase = "masuk" | "memuat" | "ujian" | "selesai" | "diputus" | "error";

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

async function post(url: string, body?: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return res.json().catch(() => ({}));
}

export default function ExamClient(props: { examId: string; judul: string; durasiMenit: number; nama: string; sudahMulai: boolean }) {
  const { examId } = props;
  const api = `/api/ujian/${examId}`;
  const [fase, setFase] = useState<Fase>(props.sudahMulai ? "memuat" : "masuk");
  const [pesan, setPesan] = useState("");
  const [questions, setQuestions] = useState<StudentQuestion[]>([]);
  const [attemptKey, setAttemptKey] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [terkunci, setTerkunci] = useState(false);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [gridOpen, setGridOpen] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const loaded = useRef(false);
  const finishing = useRef(false);
  const serverAnswers = useRef<{ questionId: string; pilihan?: string | null; teks?: string | null; ragu: boolean }[] | null>(null);

  const onRejected = useCallback((alasan: string) => {
    if (alasan === "diputus") setFase("diputus");
    else if (alasan === "selesai" || alasan === "waktu_habis") setFase("selesai");
  }, []);
  const { answers, pending, ubah, flush, init } = useAutosave(examId, attemptKey, onRejected);
  const aktif = fase === "ujian";
  const { fullscreen, masukFullscreen } = useLockMode(examId, aktif, () => setTerkunci(true));
  const kamera = useKamera(examId, fase === "masuk" || fase === "memuat" || aktif, aktif);

  const applyStatus = useCallback((d: { status?: string; terkunci?: boolean; sisaMs?: number }) => {
    if (d.status === "DIPUTUS") return setFase("diputus");
    if (d.status === "SELESAI") return setFase("selesai");
    if (typeof d.sisaMs === "number") setDeadline(Date.now() + d.sisaMs);
    if (d.terkunci) setTerkunci(true);
  }, []);

  const muat = useCallback(async () => {
    if (loaded.current) return; // the state call counts reloads, so call it once per page load
    loaded.current = true;
    setFase("memuat");
    try {
      const d = await (await fetch(`${api}/state`, { cache: "no-store" })).json();
      if (d.error) return setPesan(d.error), setFase("error");
      if (d.status === "BELUM_MULAI") return setFase("masuk"), (loaded.current = false);
      applyStatus(d);
      if (d.status !== "BERJALAN") return;
      setQuestions(d.questions);
      serverAnswers.current = d.answers;
      setAttemptKey(d.attemptKey);
      setTerkunci(!!d.terkunci);
      setFase("ujian");
    } catch {
      loaded.current = false;
      setPesan("Gagal memuat ujian. Periksa sinyal lalu coba lagi.");
      setFase("error");
    }
  }, [api, applyStatus]);

  // init answers once attemptKey (the localStorage key) is known
  useEffect(() => {
    if (attemptKey && serverAnswers.current) init(serverAnswers.current);
  }, [attemptKey, init]);

  useEffect(() => {
    if (props.sudahMulai) void muat();
  }, [props.sudahMulai, muat]);

  async function mulai(form: FormData) {
    setPesan("");
    masukFullscreen(); // needs the tap gesture
    const d = await post(`${api}/mulai`, { password: form.get("password") }).catch(() => ({ error: "Tidak ada sinyal" }));
    if (!d.ok) return setPesan(d.error ?? "Gagal masuk");
    await muat();
  }

  // countdown + heartbeat
  useEffect(() => {
    if (!aktif) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    const hb = setInterval(async () => {
      try {
        applyStatus(await post(`${api}/heartbeat`));
      } catch {
        // offline: keep counting locally
      }
    }, 10_000);
    return () => (clearInterval(t), clearInterval(hb));
  }, [aktif, api, applyStatus]);

  // answers are frozen while submitting, so nothing changes between the last save and "done"
  const [beku, setBeku] = useState(false);

  // password: needed to submit early; the time-up auto-submit sends none
  const selesai = useCallback(async (password?: string) => {
    if (finishing.current) return;
    const panjang = questions.flatMap((x, i) => ((answers[x.id]?.teks?.length ?? 0) > MAKS_ESAI ? [i + 1] : []));
    if (password !== undefined && panjang.length)
      return setPesan(`Jawaban soal nomor ${panjang.join(", ")} lebih dari ${MAKS_ESAI.toLocaleString("id-ID")} karakter dan belum tersimpan. Persingkat dulu, lalu kumpulkan.`);
    finishing.current = true;
    setBeku(true);
    const waktuHabis = password === undefined;
    try {
      const st = await kumpulkan(flush, async () => {
        const d = await post(`${api}/selesai`, { password });
        if (d.error) {
          setPesan(d.error);
          return { status: "SALAH" };
        }
        return d;
      });
      if (st === "DIPUTUS") setFase("diputus");
      else if (st === "SELESAI") setFase("selesai");
      else if (st === "SALAH") return;
      else setPesan("Jawaban belum terkirim karena sinyal lemah. Jangan tutup halaman; coba lagi sebentar.");
    } catch {
      setPesan("Gagal mengumpulkan: tidak ada sinyal. Coba lagi.");
    } finally {
      finishing.current = false;
      // an early submit that failed (wrong password, no signal) lets the student keep working; time-up stays frozen
      if (!waktuHabis) setBeku(false);
    }
  }, [api, flush, questions, answers]);

  const sisa = deadline - now;
  useEffect(() => {
    if (aktif && deadline && sisa <= 0) void selesai();
  }, [aktif, deadline, sisa, selesai]);

  async function bukaKunci(form: FormData) {
    const d = await post(`${api}/buka-kunci`, { password: form.get("password") }).catch(() => ({ error: "Tidak ada sinyal" }));
    if (d.ok) {
      // a locked page load got no questions; they arrive with the unlock
      if (d.questions?.length) {
        setQuestions(d.questions);
        init(d.answers ?? []);
      }
      setTerkunci(false);
      setPesan("");
      masukFullscreen();
      void flush();
    } else setPesan(d.error ?? "Gagal");
  }

  // ---------- comfort: font size, swipe/arrow navigation, time warnings ----------
  const [fs, setFs] = useState(17);
  const [gf, setGf] = useState<"" | "belum" | "ragu">("");
  const [flash, setFlash] = useState(0);
  const warned = useRef(new Set<number>());
  useEffect(() => {
    try {
      setFs(Number(localStorage.getItem("ujian-fs")) || 17);
    } catch {}
  }, []);
  const ukuran = (d: number) => {
    const v = Math.min(24, Math.max(14, fs + d));
    setFs(v);
    try {
      localStorage.setItem("ujian-fs", String(v));
    } catch {}
  };
  const jawab = (qid: string, patch: Parameters<typeof ubah>[1]) => {
    if (beku) return;
    ubah(qid, patch);
    setFlash((n) => n + 1);
  };
  const step = useCallback(
    (d: number) => setIdx((i) => (terkunci || gridOpen || konfirmasi ? i : Math.min(questions.length - 1, Math.max(0, i + d)))),
    [terkunci, gridOpen, konfirmasi, questions.length],
  );
  useEffect(() => {
    if (!aktif) return;
    let x = 0, y = 0;
    const ts = (e: TouchEvent) => ((x = e.touches[0].clientX), (y = e.touches[0].clientY));
    const te = (e: TouchEvent) => {
      if ((e.target as HTMLElement).id === "teks") return;
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 50) step(dx < 0 ? 1 : -1);
    };
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.id === "teks" || t.tagName === "INPUT") return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("touchstart", ts, { passive: true });
    document.addEventListener("touchend", te);
    document.addEventListener("keydown", kd);
    return () => (document.removeEventListener("touchstart", ts), document.removeEventListener("touchend", te), document.removeEventListener("keydown", kd));
  }, [aktif, step]);
  useEffect(() => {
    if (!aktif || !deadline) return;
    for (const m of [10, 5, 1])
      if (sisa <= m * 60_000 && sisa > (m - 1) * 60_000 && !warned.current.has(m)) {
        warned.current.add(m);
        toast(`Sisa waktu ${m} menit`, "warn");
      }
  }, [aktif, deadline, sisa]);
  useEffect(() => {
    window.scrollTo(0, 0); // braces: newer browsers return a Promise from scrollTo, which React rejects as a cleanup
  }, [idx]);

  // ---------- screens ----------
  if (fase === "selesai" || fase === "diputus" || fase === "error") {
    // the server closed the attempt while some answers were still only on this phone: say so instead of "saved"
    const tertinggal = questions.flatMap((x, i) => (answers[x.id]?.dirty ? [{ no: i + 1, a: answers[x.id] }] : []));
    if (fase === "selesai" && tertinggal.length)
      return (
        <div className="done">
          <div className="lock-ic"><Icon name="alert" size="lg" /></div>
          <h1>Waktu ujian sudah berakhir</h1>
          <p className="sub" style={{ margin: "8px 0 12px" }}>
            {tertinggal.length} jawaban belum sempat terkirim ke server, jadi belum ikut dinilai. Jawaban itu masih ada di HP ini.
            Jangan hapus data browser. Tunjukkan layar ini ke pengawas.
          </p>
          <ul className="card" style={{ textAlign: "left", margin: "0 0 24px", paddingLeft: 32 }}>
            {tertinggal.map(({ no, a }) => (
              <li key={no}>Soal {no}: {a.pilihan ? `pilihan ${a.pilihan}` : a.teks ? `esai, ${a.teks.length.toLocaleString("id-ID")} karakter` : "dikosongkan"}{a.ragu ? " (ragu-ragu)" : ""}</li>
            ))}
          </ul>
          <Link href="/siswa" className="btn light"><Icon name="left" size="sm" /> Kembali ke daftar ujian</Link>
        </div>
      );
    const [judul, isi] =
      fase === "selesai" ? ["Jawaban sudah dikumpulkan", "Terima kasih. Jawaban Anda tersimpan dan tidak bisa diubah lagi."]
      : fase === "diputus" ? ["Akses Anda diputus", "Silakan hubungi pengawas ujian."]
      : ["Terjadi masalah", pesan];
    return (
      <div className="done">
        <div className={`lock-ic ${fase === "selesai" ? "ok" : ""}`}><Icon name={fase === "selesai" ? "check" : fase === "diputus" ? "x" : "alert"} size="lg" /></div>
        <h1>{judul}</h1>
        <p className="sub" style={{ margin: "8px 0 24px" }}>{isi}</p>
        {fase === "error" ? (
          <button className="btn" onClick={() => location.reload()}><Icon name="refresh" size="sm" /> Coba lagi</button>
        ) : (
          <Link href="/siswa" className="btn light"><Icon name="left" size="sm" /> Kembali ke daftar ujian</Link>
        )}
      </div>
    );
  }

  if (fase === "masuk" || fase === "memuat") {
    return (
      <main className="narrow" style={{ paddingTop: "6vh" }}>
        <Link href="/siswa" className="btn ghost sm"><Icon name="left" size="sm" /> Kembali</Link>
        <div className="card" style={{ marginTop: 12, textAlign: "center" }}>
          <span className="tile" style={{ margin: "0 auto 12px" }}><Icon name="book" /></span>
          <h1>{props.judul}</h1>
          <p className="sub">{props.nama} · {props.durasiMenit} menit</p>
          {fase === "memuat" ? (
            <p className="mut" style={{ marginTop: 20 }}>Memuat soal…</p>
          ) : (
            <form action={mulai} style={{ textAlign: "left", marginTop: 18 }}>
              <div className="cam-start">
                {kamera.status === "nyala"
                  ? <video ref={kamera.pasang} className="cam" autoPlay muted playsInline aria-label="Kamera depan" />
                  : <span className="cam off"><Icon name="camera" /></span>}
                <div>
                  <b>Kamera depan</b>
                  {kamera.status === "nyala" ? <p>Menyala. Wajah Anda tampil di pojok layar selama ujian dan tidak direkam.</p>
                  : kamera.status === "minta" ? <p>Ketuk <b>Izinkan</b> saat browser meminta izin kamera.</p>
                  : kamera.status === "ditolak" ? <p className="err">Izin kamera ditolak. Ketuk ikon di kiri alamat situs → <b>Izin</b> → <b>Kamera</b> → <b>Izinkan</b>, lalu ketuk Coba lagi.</p>
                  : <p>Kamera tidak bisa dipakai di HP ini. Beri tahu pengawas; ujian tetap bisa dimulai.</p>}
                  {(kamera.status === "ditolak" || kamera.status === "tidak_ada") && (
                    <button type="button" className="btn light sm" onClick={() => void kamera.nyalakan()}><Icon name="refresh" size="sm" /> Coba lagi</button>
                  )}
                </div>
              </div>
              <label className="l" htmlFor="pm">Password Masuk</label>
              <input id="pm" name="password" className="i" autoComplete="off" placeholder="Minta ke pengawas" required />
              <ul className="rules">
                <li><Icon name="check" size="sm" />Jawaban tersimpan otomatis setiap kali dipilih.</li>
                <li><Icon name="lock" size="sm" />Pindah aplikasi, tab, atau tombol kembali akan mengunci layar.</li>
                <li><Icon name="clock" size="sm" />Waktu tetap berjalan walaupun layar terkunci.</li>
              </ul>
              {/* a web page cannot see the notification shade, so DND and screen pinning are checked by the student and the supervisor */}
              <fieldset className="ready-list">
                <legend className="l">Sebelum mulai</legend>
                <label className="check"><input type="checkbox" required /> Mode Jangan Ganggu sudah menyala</label>
                <label className="check"><input type="checkbox" required /> Layar sudah disematkan</label>
                <label className="check"><input type="checkbox" required /> Saya siap mengerjakan dengan jujur</label>
              </fieldset>
              <details className="howto">
                <summary>Cara menyalakan (lakukan sebelum menekan Mulai ujian)</summary>
                <ul>
                  <li><b>Jangan Ganggu:</b> tarik panel notifikasi, ketuk <b>Jangan Ganggu</b>. Di iPhone: buka Pusat Kontrol, ketuk <b>Fokus</b> lalu <b>Jangan Ganggu</b>.</li>
                  <li><b>Sematkan layar (Android):</b> Pengaturan → Keamanan → <b>Sematkan aplikasi</b>, aktifkan. Buka daftar aplikasi terbaru, ketuk ikon Chrome di atas jendelanya, pilih <b>Sematkan</b>.</li>
                  <li><b>iPhone:</b> Pengaturan → Aksesibilitas → <b>Akses Terpandu</b>, aktifkan. Di halaman ini tekan tombol samping 3 kali, lalu <b>Mulai</b>.</li>
                  <li><b>Setelah ujian:</b> Android, tekan dan tahan tombol Kembali dan Ringkasan bersamaan (atau usap ke atas lalu tahan). iPhone, tekan tombol samping 3 kali.</li>
                </ul>
              </details>
              {pesan && <p className="err" role="alert">{pesan}</p>}
              {/* a blocked camera must be allowed first; a phone without a working camera may still start */}
              <button className="btn block" style={{ marginTop: 14 }} disabled={kamera.status === "ditolak"}><Icon name="send" size="sm" /> Mulai ujian</button>
            </form>
          )}
        </div>
      </main>
    );
  }

  const q = questions[idx];
  const a = q ? answers[q.id] : undefined;
  const dijawab = (id: string) => !!(answers[id]?.pilihan || answers[id]?.teks?.trim());
  const nDij = questions.filter((x) => dijawab(x.id)).length;
  const nRagu = questions.filter((x) => answers[x.id]?.ragu).length;

  return (
    <div className="noselect">
      <header className="ex-top">
        <div className="in">
          <div className="ex-title">
            <b>{props.judul}</b>
            {pending ? (
              <span className="saved" style={{ color: "var(--warn)" }}><Icon name="wifi" size="sm" /> Menunggu sinyal… ({pending})</span>
            ) : (
              <span key={flash} className={`saved ${flash ? "flash" : ""}`}><Icon name="check" size="sm" /> Tersimpan · {nDij}/{questions.length}</span>
            )}
          </div>
          <div className="fsz" role="group" aria-label="Ukuran huruf">
            <button onClick={() => ukuran(-2)} aria-label="Perkecil huruf">A−</button>
            <button onClick={() => ukuran(2)} aria-label="Perbesar huruf">A+</button>
          </div>
          <span className={`timer ${sisa < 5 * 60_000 ? "low" : ""}`} role="timer" aria-label="Sisa waktu"><Icon name="clock" size="sm" />{deadline ? fmt(sisa) : "--:--"}</span>
        </div>
        <div className="progress" aria-hidden="true"><i style={{ width: `${questions.length ? (nDij / questions.length) * 100 : 0}%` }} /></div>
      </header>

      {!fullscreen && <button className="fsbar" onClick={masukFullscreen}><Icon name="max" size="sm" /> Kembali ke layar penuh</button>}

      {kamera.status === "nyala" ? (
        <video ref={kamera.pasang} className="cam cam-pip" autoPlay muted playsInline aria-label="Kamera depan" />
      ) : kamera.status !== "minta" && (
        <button className="cam cam-pip off" onClick={() => void kamera.nyalakan()} aria-label="Kamera mati, ketuk untuk menyalakan">
          <Icon name="camera" /><span>Kamera mati</span>
        </button>
      )}

      {q && !terkunci && (
        <div className="ex-body" style={{ ["--qfs" as string]: `${fs}px` }}>
          <div className="q-label"><span className="q-num">{idx + 1}</span>Soal {idx + 1} dari {questions.length}{a?.ragu && <span className="pill p-amber">Ragu-ragu</span>}</div>
          <div className="q-card soal" dangerouslySetInnerHTML={{ __html: q.html }} />
          {q.jenis === "PG" ? (
            <div className="opts" role="radiogroup" aria-label="Pilihan jawaban">
              {q.options.map((o) => {
                const on = a?.pilihan === o.huruf;
                return (
                  <button key={o.huruf} className={`opt ${on ? "on" : ""}`} role="radio" aria-checked={on} disabled={beku} onClick={() => jawab(q.id, { pilihan: o.huruf, ragu: a?.ragu ?? false })}>
                    <span className="h">{o.huruf}</span>
                    <span className="soal" dangerouslySetInnerHTML={{ __html: o.html }} />
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <label className="l" htmlFor="teks" style={{ marginTop: 16 }}>Jawaban Anda</label>
              <textarea id="teks" className="i" placeholder="Tulis jawaban di sini…" style={{ minHeight: 200, userSelect: "text", WebkitUserSelect: "text" }}
                maxLength={MAKS_ESAI} readOnly={beku} aria-describedby="sisa-karakter"
                value={a?.teks ?? ""} onChange={(e) => jawab(q.id, { teks: e.target.value, ragu: a?.ragu ?? false })} />
              <p id="sisa-karakter" className={`mut ${(a?.teks?.length ?? 0) > MAKS_ESAI * 0.9 ? "err" : ""}`} style={{ margin: "6px 0 0", fontSize: 13, textAlign: "right" }}>
                {(a?.teks?.length ?? 0) > MAKS_ESAI && "Terlalu panjang, belum tersimpan. Persingkat jawaban ini. "}
                {(a?.teks?.length ?? 0).toLocaleString("id-ID")} / {MAKS_ESAI.toLocaleString("id-ID")} karakter
              </p>
            </>
          )}
          <p className="swipe-hint">Geser layar ke kiri/kanan untuk pindah soal</p>
        </div>
      )}

      <nav className="ex-nav" aria-label="Navigasi soal">
        <div className="g">
          <button className="btn light" disabled={idx === 0} onClick={() => step(-1)}><Icon name="left" /><span>Sebelumnya</span></button>
          <button className={`btn ragu ${a?.ragu ? "on" : ""}`} aria-pressed={!!a?.ragu} onClick={() => q && jawab(q.id, { ragu: !a?.ragu })}><Icon name="flag" /><span>Ragu</span></button>
          <button className="btn light" onClick={() => setGridOpen(true)}><Icon name="grid" /><span>Nomor</span></button>
          {idx < questions.length - 1 ? (
            <button className="btn" onClick={() => step(1)}><Icon name="right" /><span>Berikutnya</span></button>
          ) : (
            <button className="btn green" onClick={() => setKonfirmasi(true)}><Icon name="send" /><span>Selesai</span></button>
          )}
        </div>
      </nav>

      {gridOpen && (
        <div className="sheet" onClick={() => setGridOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Nomor soal">
            <div className="grab" />
            <div className="row"><h2 style={{ margin: 0 }}>Nomor soal</h2><span className="spacer" /><button className="iconbtn" onClick={() => setGridOpen(false)} aria-label="Tutup"><Icon name="x" /></button></div>
            <nav className="seg" style={{ marginTop: 12 }} aria-label="Saring nomor">
              {([["", "Semua"], ["belum", `Belum (${questions.length - nDij})`], ["ragu", `Ragu (${nRagu})`]] as const).map(([v, l]) => (
                <button key={v} className={gf === v ? "on" : ""} onClick={() => setGf(v)}>{l}</button>
              ))}
            </nav>
            <div className="nums">
              {questions.map((x, i) =>
                (gf === "belum" && dijawab(x.id)) || (gf === "ragu" && !answers[x.id]?.ragu) ? null : (
                  <button key={x.id} aria-label={`Soal ${i + 1}`} onClick={() => (setIdx(i), setGridOpen(false))}
                    className={`${answers[x.id]?.ragu ? "r" : dijawab(x.id) ? "d" : ""} ${i === idx ? "c" : ""}`}>{i + 1}</button>
                ),
              )}
            </div>
            <div className="legend"><span><i style={{ background: "var(--success)", borderColor: "var(--success)" }} />Dijawab</span><span><i style={{ background: "#fbbf24", borderColor: "#f59e0b" }} />Ragu-ragu</span><span><i />Belum</span></div>
            <button className="btn green block" style={{ marginTop: 16 }} onClick={() => (setGridOpen(false), setKonfirmasi(true))}><Icon name="send" size="sm" /> Selesai ujian</button>
          </div>
        </div>
      )}

      {konfirmasi && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="mt">
          <div className="card">
            <h2 id="mt">Kumpulkan jawaban?</h2>
            <p className="mut" style={{ margin: 0 }}>Setelah dikumpulkan, jawaban tidak bisa diubah lagi.</p>
            <div className="sum">
              <div><b style={{ color: "var(--success)" }}>{nDij}</b><span>Dijawab</span></div>
              <div><b style={{ color: "var(--danger)" }}>{questions.length - nDij}</b><span>Belum</span></div>
              <div><b style={{ color: "#b45309" }}>{nRagu}</b><span>Ragu-ragu</span></div>
            </div>
            <form action={(f) => selesai(String(f.get("password") ?? ""))}>
              <label className="l" htmlFor="pk-kumpul" style={{ marginTop: 14 }}>Password Keluar</label>
              <input id="pk-kumpul" name="password" type="password" className="i" placeholder="Minta ke pengawas" autoComplete="off" required />
              {pesan && <p className="err" role="alert">{pesan}</p>}
              <div className="row" style={{ marginTop: 12 }}>
                <button type="button" className="btn light" style={{ flex: 1 }} onClick={() => (setPesan(""), setKonfirmasi(false))}>Periksa lagi</button>
                <button className="btn green" style={{ flex: 1 }}><Icon name="send" size="sm" /> Kumpulkan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {terkunci && (
        <div className="lock" role="alertdialog" aria-modal="true" aria-labelledby="lt">
          <form action={bukaKunci} className="card">
            <div className="lock-ic"><Icon name="lock" size="lg" /></div>
            <h2 id="lt" style={{ fontSize: 22 }}>Ujian terkunci</h2>
            <p className="mut" style={{ margin: "6px 0 18px" }}>Anda meninggalkan halaman ujian. Panggil pengawas untuk memasukkan <b>Password Keluar</b>.</p>
            <input name="password" type="password" className="i" placeholder="Password Keluar" aria-label="Password Keluar" style={{ textAlign: "center", fontSize: 18, letterSpacing: ".1em" }} autoComplete="off" required />
            {pesan && <p className="err" role="alert">{pesan}</p>}
            <button className="btn block" style={{ marginTop: 12 }}><Icon name="unlock" size="sm" /> Buka kunci</button>
            <p className="mut" style={{ margin: "14px 0 0", display: "flex", gap: 6, justifyContent: "center", alignItems: "center" }}><Icon name="clock" size="sm" /> Waktu tetap berjalan · <b>{deadline ? fmt(sisa) : "--:--"}</b></p>
          </form>
        </div>
      )}
    </div>
  );
}
