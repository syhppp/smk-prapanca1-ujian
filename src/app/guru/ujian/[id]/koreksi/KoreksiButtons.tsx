"use client";

import { useState, useTransition } from "react";
import Icon from "@/components/Icon";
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
    <div className="row" aria-busy={pending}>
      <button onClick={() => pilih(true)} className={`btn sm ${nilai === true ? "green" : "light"}`} aria-pressed={nilai === true}><Icon name="check" size="sm" /> Benar</button>
      <button onClick={() => pilih(false)} className={`btn sm ${nilai === false ? "red" : "light"}`} aria-pressed={nilai === false}><Icon name="x" size="sm" /> Salah</button>
    </div>
  );
}
