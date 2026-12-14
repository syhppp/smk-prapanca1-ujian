"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAKS_ESAI } from "@/lib/attempt";

export type Jawaban = { pilihan?: string | null; teks?: string | null; ragu: boolean };
type Stored = Record<string, Jawaban & { dirty?: boolean }>;
type ServerAnswer = { questionId: string } & Jawaban;

const load = (key: string): Stored => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
};
const save = (key: string, v: Stored) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // storage full or blocked: answers are still sent to the server
  }
};

/**
 * Every change is kept in localStorage first, then sent to the server (debounced, retried on `online` and every 15 s).
 * An item stays dirty until the server confirms it, so nothing is lost on a weak signal or reload.
 */
export function useAutosave(examId: string, attemptKey: string | null, onRejected: (alasan: string) => void) {
  const key = `ujian:${examId}:${attemptKey}`;
  const [answers, setAnswers] = useState<Stored>({});
  const [pending, setPending] = useState(0);
  const ref = useRef<Stored>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushing = useRef(false);

  const commit = (next: Stored) => {
    ref.current = next;
    save(key, next);
    setAnswers(next);
    setPending(Object.values(next).filter((a) => a.dirty).length);
  };

  /** true only when every change, including ones made while a request was in flight, is confirmed by the server. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (!attemptKey || flushing.current) return false;
    flushing.current = true;
    try {
      // a few rounds: each one sends what changed during the previous request
      for (let round = 0; round < 5; round++) {
        // an essay over the limit (a draft from before the limit existed) stays local until shortened, so the server
        // does not reject the whole batch and hold back every other answer
        const dirty = Object.entries(ref.current).filter(([, a]) => a.dirty && (a.teks?.length ?? 0) <= MAKS_ESAI);
        if (dirty.length === 0) break;
        const sent = dirty.map(([questionId, a]) => ({ questionId, pilihan: a.pilihan ?? null, teks: a.teks ?? null, ragu: a.ragu }));
        const res = await fetch(`/api/ujian/${examId}/jawab`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: sent }),
        });
        const data = await res.json();
        if (!data.ok) {
          if (data.alasan) onRejected(data.alasan);
          return false;
        }
        // clear dirty only for items unchanged since they were sent (undefined and null both mean "empty")
        const next = { ...ref.current };
        for (const s of sent) {
          const cur = next[s.questionId];
          if (cur && (cur.pilihan ?? null) === s.pilihan && (cur.teks ?? null) === s.teks && cur.ragu === s.ragu) next[s.questionId] = { ...cur, dirty: false };
        }
        commit(next);
      }
      return Object.values(ref.current).every((a) => !a.dirty);
    } catch {
      return false; // offline: stays dirty, retried later
    } finally {
      flushing.current = false;
    }
  }, [attemptKey, examId, onRejected]);

  /** Merge server answers with local items still waiting to be sent (local wins for dirty ones). */
  const init = useCallback((server: ServerAnswer[]) => {
    const local = load(key);
    const next: Stored = {};
    for (const a of server) next[a.questionId] = { pilihan: a.pilihan, teks: a.teks, ragu: a.ragu };
    for (const [qid, a] of Object.entries(local)) if (a.dirty) next[qid] = a;
    commit(next);
  }, [key]);

  const ubah = (questionId: string, patch: Partial<Jawaban>) => {
    const cur = ref.current[questionId] ?? { ragu: false };
    commit({ ...ref.current, [questionId]: { ...cur, ...patch, dirty: true } });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };

  useEffect(() => {
    if (!attemptKey) return;
    const onOnline = () => void flush();
    window.addEventListener("online", onOnline);
    const iv = setInterval(flush, 15_000);
    return () => {
      window.removeEventListener("online", onOnline);
      clearInterval(iv);
    };
  }, [attemptKey, flush]);

  return { answers, pending, ubah, flush, init };
}
