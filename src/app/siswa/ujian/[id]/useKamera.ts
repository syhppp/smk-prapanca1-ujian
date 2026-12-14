"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** minta = waiting for the browser; ditolak = the student blocked it; tidak_ada = no usable camera; mati = it stopped mid-exam. */
export type StatusKamera = "minta" | "nyala" | "ditolak" | "tidak_ada" | "mati";

/**
 * Front camera shown only on the student's own screen as a deterrent: nothing is uploaded.
 * Turned on while `perlu` (start screen and exam) so the permission prompt appears before the lock mode is active.
 * While `aktif` (exam running), a camera that is not on is logged once as a note (not a locking violation).
 */
export function useKamera(examId: string, perlu: boolean, aktif: boolean) {
  const [status, setStatus] = useState<StatusKamera>("minta");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // bumped on every stop: a request still waiting for the prompt when the camera was stopped drops its stream
  const gen = useRef(0);

  const matikan = useCallback(() => {
    gen.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const nyalakan = useCallback(async () => {
    if (streamRef.current) return;
    const g = gen.current;
    setStatus("minta");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
      // small portrait frame: enough for a face, light on battery and heat
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 240 }, height: { ideal: 320 } }, audio: false });
      if (g !== gen.current || streamRef.current) return void s.getTracks().forEach((t) => t.stop());
      streamRef.current = s;
      setStream(s);
      setStatus("nyala");
      s.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (streamRef.current !== s) return;
        streamRef.current = null;
        setStream(null);
        setStatus("mati");
      });
    } catch (e) {
      if (g !== gen.current) return;
      const nama = (e as DOMException).name;
      setStatus(nama === "NotAllowedError" || nama === "SecurityError" ? "ditolak" : "tidak_ada");
    }
  }, []);

  useEffect(() => {
    if (!perlu) return;
    void nyalakan();
    return matikan;
  }, [perlu, nyalakan, matikan]);

  // one note per "camera off" period; it counts as sent only once the server answered, otherwise it is retried
  // when the signal returns and every 30 s
  const tercatat = useRef(false);
  const perluCatat = aktif && status !== "nyala" && status !== "minta";
  useEffect(() => {
    if (status === "nyala") tercatat.current = false; // a later stop is logged again
  }, [status]);
  useEffect(() => {
    if (!perluCatat) return;
    let sedang = false;
    const kirim = async () => {
      if (tercatat.current || sedang) return;
      sedang = true;
      try {
        const r = await fetch(`/api/ujian/${examId}/pelanggaran`, { method: "POST", body: JSON.stringify({ jenis: "kamera_mati" }), keepalive: true });
        if (r.ok) tercatat.current = true;
      } catch {
        // offline: the next "online" event or tick tries again
      } finally {
        sedang = false;
      }
    };
    void kirim();
    window.addEventListener("online", kirim);
    const iv = setInterval(kirim, 30_000);
    return () => (window.removeEventListener("online", kirim), clearInterval(iv));
  }, [perluCatat, examId]);

  /** Ref callback for every <video> that shows the preview. */
  const pasang = useCallback((v: HTMLVideoElement | null) => {
    if (v && v.srcObject !== stream) v.srcObject = stream;
  }, [stream]);

  return { status, nyalakan, pasang };
}
