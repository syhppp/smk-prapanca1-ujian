"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-fetches the server component every `ms` while the tab is visible (live dashboard numbers). */
export default function AutoRefresh({ ms = 5000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const iv = setInterval(() => {
      if (document.visibilityState === "visible" && !document.querySelector(".modal")) router.refresh();
    }, ms);
    return () => clearInterval(iv);
  }, [router, ms]);
  return null;
}
