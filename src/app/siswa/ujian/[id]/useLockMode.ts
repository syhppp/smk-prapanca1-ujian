"use client";

import { useEffect, useRef, useState } from "react";
import type { JenisPelanggaran } from "@/lib/attempt";

const MENGUNCI = new Set<JenisPelanggaran>(["tab_tersembunyi", "kembali", "tutup_atau_reload", "muat_ulang"]);
const BLOCKED_KEYS = new Set(["t", "w", "n", "c", "v", "u", "p", "x", "a", "s"]);

/**
 * Browsers cannot block Home or a new tab. This detects leaving the page, locks the screen at once
 * (client side, before the server answers) and reports each event; the server keeps the real lock state.
 */
export function useLockMode(examId: string, active: boolean, onLock: () => void) {
  const [fullscreen, setFullscreen] = useState(true);
  const lockRef = useRef(onLock);
  lockRef.current = onLock;

  useEffect(() => {
    if (!active) return;
    const url = `/api/ujian/${examId}/pelanggaran`;
    // reports that failed offline are retried, so leaving the page without signal is still logged
    const gagal: JenisPelanggaran[] = [];
    const kirim = (jenis: JenisPelanggaran) =>
      fetch(url, { method: "POST", body: JSON.stringify({ jenis }), keepalive: true }).catch(() => void gagal.push(jenis));
    const ulang = () => gagal.splice(0).forEach(kirim);
    const lapor = (jenis: JenisPelanggaran) => {
      if (MENGUNCI.has(jenis)) lockRef.current();
      void kirim(jenis);
    };
    const retry = setInterval(ulang, 10_000);
    window.addEventListener("online", ulang);

    const onVisibility = () => document.visibilityState === "hidden" && lapor("tab_tersembunyi");
    // blur while still visible = notification shade or a system pop-up: logged only
    const onBlur = () => setTimeout(() => document.visibilityState === "visible" && !document.hasFocus() && lapor("blur"), 300);
    const onFullscreen = () => {
      const fs = !!document.fullscreenElement;
      setFullscreen(fs);
      if (!fs) lapor("keluar_fullscreen");
    };
    const onPop = () => {
      history.pushState(null, "", location.href);
      lapor("kembali");
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      navigator.sendBeacon(url, JSON.stringify({ jenis: "tutup_atau_reload" }));
      e.preventDefault();
      e.returnValue = "";
    };
    const block = (e: Event) => e.preventDefault();
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === "F12" || ((e.ctrlKey || e.metaKey) && (BLOCKED_KEYS.has(k) || (e.shiftKey && k === "i")))) e.preventDefault();
    };

    history.pushState(null, "", location.href);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("keydown", onKey);
    for (const ev of ["contextmenu", "copy", "cut", "paste", "selectstart", "dragstart"]) document.addEventListener(ev, block);
    setFullscreen(!document.fullscreenEnabled || !!document.fullscreenElement);

    return () => {
      clearInterval(retry);
      window.removeEventListener("online", ulang);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("keydown", onKey);
      for (const ev of ["contextmenu", "copy", "cut", "paste", "selectstart", "dragstart"]) document.removeEventListener(ev, block);
    };
  }, [active, examId]);

  return { fullscreen, masukFullscreen: () => document.documentElement.requestFullscreen?.().catch(() => {}) };
}
