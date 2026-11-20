"use client";

import { useEffect, useState } from "react";

/** Shows a timestamp in the viewer's timezone (server runs in UTC on Vercel). */
export default function LocalTime({ iso }: { iso: string }) {
  const [s, setS] = useState("");
  useEffect(() => {
    setS(new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }));
  }, [iso]);
  return <time dateTime={iso}>{s}</time>;
}
