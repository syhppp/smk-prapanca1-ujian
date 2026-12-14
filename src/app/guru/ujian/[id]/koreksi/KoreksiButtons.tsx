"use client";

import { useState, useTransition } from "react";
import Icon from "@/components/Icon";
import { toast } from "@/lib/ui";
import { setKoreksi } from "./actions";

/** Benar/Salah as one segmented control; saves on tap and rolls back if the save fails. */
export default function KoreksiButtons({ answerId, awal }: { answerId: string; awal: boolean | null }) {
  const [nilai, setNilai] = useState(awal);
  const [pending, start] = useTransition();
  const pilih = (b: boolean) => {
    const lama = nilai;
    setNilai(b);
    start(async () => {
      try {
        if (await setKoreksi(answerId, b)) return;
        toast("Siswa ini belum selesai mengerjakan. Koreksi setelah jawabannya final.", "warn");
      } catch {
        toast("Koreksi gagal disimpan. Periksa sinyal.", "err");
      }
      setNilai(lama);
    });
  };
  return (
    <div className="judge" role="group" aria-label="Koreksi jawaban" aria-busy={pending}>
      <button className="yes" onClick={() => pilih(true)} aria-pressed={nilai === true}><Icon name="check" size="sm" /> Benar</button>
      <button className="no" onClick={() => pilih(false)} aria-pressed={nilai === false}><Icon name="x" size="sm" /> Salah</button>
    </div>
  );
}
