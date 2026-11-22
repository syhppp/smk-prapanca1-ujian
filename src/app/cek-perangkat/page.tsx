"use client";

import { useEffect, useRef, useState } from "react";

// shortcut: diagnostic page to learn which signals a phone gives when the notification shade is pulled; nothing is
// sent or stored. Remove once the detection in useLockMode is confirmed on the school's phones.
export default function CekPerangkat() {
  const [log, setLog] = useState<string[]>([]);
  const [st, setSt] = useState("");
  const [ua, setUa] = useState("");
  const t0 = useRef(0);

  useEffect(() => {
    t0.current = performance.now();
    setUa(navigator.userAgent);
    const add = (s: string) => setLog((l) => [`${((performance.now() - t0.current) / 1000).toFixed(1)}s  ${s}`, ...l].slice(0, 60));
    const y = (e: TouchEvent) => Math.round((e.touches[0] ?? e.changedTouches[0])?.clientY ?? -1);
    const on: [EventTarget, string, (e: Event) => void][] = [
      [window, "blur", () => add("blur (fokus hilang)")],
      [window, "focus", () => add("focus (fokus kembali)")],
      [document, "visibilitychange", () => add(`visibilitychange → ${document.visibilityState}`)],
      [document, "touchstart", (e) => add(`touchstart y=${y(e as TouchEvent)}`)],
      [document, "touchend", (e) => add(`touchend y=${y(e as TouchEvent)}`)],
      [document, "touchcancel", (e) => add(`touchcancel y=${y(e as TouchEvent)}`)],
      [window, "resize", () => add(`resize ${innerWidth}×${innerHeight}`)],
      [document, "fullscreenchange", () => add(`fullscreen ${document.fullscreenElement ? "masuk" : "keluar"}`)],
      [window, "pagehide", () => add("pagehide")],
      [window, "pageshow", () => add("pageshow")],
    ];
    for (const [t, n, f] of on) t.addEventListener(n, f, { passive: true });
    let fokus = document.hasFocus();
    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      if (now - last > 700) add(`layar berhenti digambar ${Math.round(now - last)} ms`);
      last = now;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const iv = setInterval(() => {
      const f = document.hasFocus();
      if (f !== fokus) add(`hasFocus → ${f}`), (fokus = f);
      setSt(`terlihat: ${document.visibilityState} · fokus: ${f} · layar penuh: ${!!document.fullscreenElement}`);
    }, 250);
    return () => {
      for (const [t, n, f] of on) t.removeEventListener(n, f);
      cancelAnimationFrame(raf);
      clearInterval(iv);
    };
  }, []);

  return (
    <main className="narrow">
      <div className="page-head"><div><h1>Cek perangkat</h1><p className="sub">Untuk mengetahui apa yang terdeteksi saat panel notifikasi dibuka. Tidak ada data yang dikirim.</p></div></div>
      <div className="card">
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
          <li>Tekan <b>Layar penuh</b> (seperti saat ujian).</li>
          <li>Tarik panel notifikasi dari atas, tunggu 2 detik, lalu tutup lagi.</li>
          <li>Ulangi tanpa layar penuh, lalu screenshot daftar di bawah.</li>
        </ol>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn sm" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>Layar penuh</button>
          <button className="btn sm light" onClick={() => setLog([])}>Hapus log</button>
        </div>
        <p className="mut" style={{ marginTop: 12 }}>{st}</p>
      </div>
      <div className="card">
        <pre style={{ margin: 0, whiteSpace: "pre-wrap", minHeight: 160 }}>{log.length ? log.join("\n") : "Belum ada kejadian."}</pre>
        <p className="mut" style={{ marginTop: 10 }}>{ua}</p>
      </div>
    </main>
  );
}
