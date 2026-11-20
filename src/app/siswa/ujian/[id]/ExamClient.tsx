"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { StudentQuestion } from "@/lib/exam-access";
import { kumpulkan } from "@/lib/kumpulkan";
import { useAutosave } from "./useAutosave";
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

  const selesai = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const st = await kumpulkan(flush, () => post(`${api}/selesai`));
      if (st === "DIPUTUS") setFase("diputus");
      else if (st === "SELESAI") setFase("selesai");
      else setPesan("Jawaban belum terkirim karena sinyal lemah. Jangan tutup halaman; coba lagi sebentar.");
    } catch {
      setPesan("Gagal mengumpulkan: tidak ada sinyal. Coba lagi.");
    } finally {
      finishing.current = false;
    }
  }, [api, flush]);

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

  // ---------- screens ----------
  if (fase === "selesai" || fase === "diputus" || fase === "error") {
    const [judul, isi] =
      fase === "selesai" ? ["Jawaban sudah dikumpulkan", "Terima kasih. Anda tidak bisa mengubah jawaban lagi."]
      : fase === "diputus" ? ["Akses Anda diputus", "Hubungi pengawas."]
      : ["Terjadi masalah", pesan];
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className={`text-2xl font-bold ${fase === "diputus" ? "text-red-600" : ""}`}>{judul}</h1>
        <p className="text-slate-600">{isi}</p>
        {fase === "error" ? (
          <button className="btn" onClick={() => location.reload()}>Coba lagi</button>
        ) : (
          <Link href="/siswa" className="btn-light">Kembali ke daftar ujian</Link>
        )}
      </main>
    );
  }

  if (fase === "masuk" || fase === "memuat") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-4">
        <div className="text-center">
          <h1 className="text-xl font-bold">{props.judul}</h1>
          <p className="text-slate-600">{props.nama} · {props.durasiMenit} menit</p>
        </div>
        {fase === "memuat" ? (
          <p className="text-center text-slate-600">Memuat soal…</p>
        ) : (
          <form action={mulai} className="card space-y-3">
            <label className="label" htmlFor="pm">Password Masuk</label>
            <input id="pm" name="password" className="input" autoComplete="off" required />
            <p className="text-xs text-slate-600">Selama ujian jangan pindah aplikasi, membuka tab lain, atau menekan tombol kembali/Home. Layar akan terkunci dan tercatat sebagai pelanggaran.</p>
            {pesan && <p className="text-sm text-red-600" role="alert">{pesan}</p>}
            <button className="btn w-full">Mulai ujian</button>
            <Link href="/siswa" className="block text-center text-sm text-blue-700">Kembali</Link>
          </form>
        )}
      </main>
    );
  }

  const q = questions[idx];
  const a = q ? answers[q.id] : undefined;
  const dijawab = (id: string) => !!(answers[id]?.pilihan || answers[id]?.teks?.trim());
  const belum = questions.filter((x) => !dijawab(x.id)).length;
  const ragu = questions.filter((x) => answers[x.id]?.ragu).length;

  return (
    <div className="flex min-h-dvh select-none flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{props.judul}</p>
          <p className={`text-xs ${pending ? "text-amber-700" : "text-green-700"}`}>{pending ? `Menunggu sinyal… (${pending})` : "Tersimpan"}</p>
        </div>
        <span className={`rounded-lg px-2 py-1 font-mono text-lg font-bold ${sisa < 5 * 60_000 ? "bg-red-100 text-red-700" : "bg-slate-100"}`} aria-label="Sisa waktu">
          {deadline ? fmt(sisa) : "--:--"}
        </span>
      </header>

      {!fullscreen && (
        <button onClick={masukFullscreen} className="bg-amber-100 py-2 text-sm text-amber-900">Kembali ke layar penuh</button>
      )}

      {q && !terkunci && (
        <main className="mx-auto w-full max-w-2xl flex-1 p-4 pb-40">
          <p className="mb-2 text-sm font-semibold text-slate-600">Soal {idx + 1} dari {questions.length}</p>
          <div className="soal text-base leading-relaxed" dangerouslySetInnerHTML={{ __html: q.html }} />
          {q.jenis === "PG" ? (
            <div className="mt-4 space-y-2">
              {q.options.map((o) => {
                const on = a?.pilihan === o.huruf;
                return (
                  <button
                    key={o.huruf}
                    onClick={() => ubah(q.id, { pilihan: o.huruf, ragu: a?.ragu ?? false })}
                    className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left ${on ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white"}`}
                    aria-pressed={on}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${on ? "bg-blue-600 text-white" : "bg-slate-100"}`}>{o.huruf}</span>
                    <span className="soal pt-1" dangerouslySetInnerHTML={{ __html: o.html }} />
                  </button>
                );
              })}
            </div>
          ) : (
            <textarea
              className="input mt-4 min-h-48 select-text"
              placeholder="Tulis jawaban Anda…"
              value={a?.teks ?? ""}
              onChange={(e) => ubah(q.id, { teks: e.target.value, ragu: a?.ragu ?? false })}
            />
          )}
        </main>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white p-2">
        <div className="mx-auto grid max-w-2xl grid-cols-4 gap-2 text-sm">
          <button className="btn-light px-2" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>‹ Sebelumnya</button>
          <button
            className={`rounded-lg px-2 py-2.5 font-medium ${a?.ragu ? "bg-amber-400 text-amber-950" : "border border-amber-400 text-amber-800"}`}
            onClick={() => q && ubah(q.id, { ragu: !a?.ragu })}
          >
            Ragu-ragu
          </button>
          <button className="btn-light px-2" onClick={() => setGridOpen(true)}>Nomor</button>
          {idx < questions.length - 1 ? (
            <button className="btn px-2" onClick={() => setIdx(idx + 1)}>Berikutnya ›</button>
          ) : (
            <button className="btn bg-green-700 px-2 hover:bg-green-800" onClick={() => setKonfirmasi(true)}>Selesai</button>
          )}
        </div>
      </nav>

      {gridOpen && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40" onClick={() => setGridOpen(false)}>
          <div className="max-h-[70dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-semibold">Nomor soal</p>
              <button className="text-blue-700" onClick={() => setGridOpen(false)}>Tutup</button>
            </div>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
              {questions.map((x, i) => (
                <button
                  key={x.id}
                  onClick={() => (setIdx(i), setGridOpen(false))}
                  className={`h-11 rounded-lg border text-sm font-semibold ${
                    answers[x.id]?.ragu ? "border-amber-400 bg-amber-300" : dijawab(x.id) ? "border-green-600 bg-green-600 text-white" : "border-slate-300 bg-white"
                  } ${i === idx ? "ring-2 ring-blue-600 ring-offset-1" : ""}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-600">Hijau = dijawab · Kuning = ragu-ragu · Putih = belum</p>
            <button className="btn mt-3 w-full bg-green-700 hover:bg-green-800" onClick={() => (setGridOpen(false), setKonfirmasi(true))}>Selesai ujian</button>
          </div>
        </div>
      )}

      {konfirmasi && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-sm space-y-3">
            <h2 className="text-lg font-bold">Kumpulkan jawaban?</h2>
            <p className="text-sm">{belum} soal belum dijawab, {ragu} soal ragu-ragu. Setelah dikumpulkan, jawaban tidak bisa diubah.</p>
            {pesan && <p className="text-sm text-red-600">{pesan}</p>}
            <div className="flex gap-2">
              <button className="btn-light flex-1" onClick={() => setKonfirmasi(false)}>Batal</button>
              <button className="btn flex-1 bg-green-700 hover:bg-green-800" onClick={selesai}>Ya, kumpulkan</button>
            </div>
          </div>
        </div>
      )}

      {terkunci && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900 p-4" role="alertdialog" aria-modal="true">
          <form action={bukaKunci} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 text-center">
            <p className="text-4xl" aria-hidden>🔒</p>
            <h2 className="text-xl font-bold">Ujian terkunci</h2>
            <p className="text-sm text-slate-600">Anda meninggalkan halaman ujian. Panggil pengawas untuk memasukkan Password Keluar.</p>
            <input name="password" type="password" className="input text-center" placeholder="Password Keluar" autoComplete="off" required />
            {pesan && <p className="text-sm text-red-600" role="alert">{pesan}</p>}
            <button className="btn w-full">Buka</button>
            <p className="text-xs text-slate-500">Waktu ujian tetap berjalan: {deadline ? fmt(sisa) : "--:--"}</p>
          </form>
        </div>
      )}
    </div>
  );
}
