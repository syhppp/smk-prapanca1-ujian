"use client";

import { useState, useTransition } from "react";
import { setKoreksi } from "./actions";

export default function KoreksiButtons({ answerId, awal }: { answerId: string; awal: boolean | null }) {
  const [nilai, setNilai] = useState(awal);
  const [pending, start] = useTransition();
  const pilih = (b: boolean) => {
    const lama = nilai;
    setNilai(b);
    start(async () => {
      try {
        await setKoreksi(answerId, b);
      } catch {
        setNilai(lama);
      }
    });
  };
  return (
    <div className="flex gap-2" aria-busy={pending}>
      <button onClick={() => pilih(true)} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${nilai === true ? "border-green-700 bg-green-700 text-white" : "border-green-700 text-green-800"}`} aria-pressed={nilai === true}>
        ✓ Benar
      </button>
      <button onClick={() => pilih(false)} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${nilai === false ? "border-red-600 bg-red-600 text-white" : "border-red-600 text-red-700"}`} aria-pressed={nilai === false}>
        ✗ Salah
      </button>
    </div>
  );
}
