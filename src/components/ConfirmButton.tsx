"use client";

import { useRef } from "react";
import { ask } from "@/lib/ui";

/** Button inside a server-action form that asks with an in-page dialog before submitting. */
export default function ConfirmButton({
  title,
  message,
  okLabel = "Ya, lanjutkan",
  danger = true,
  className,
  children,
}: {
  title: string;
  message: string;
  okLabel?: string;
  danger?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      onClick={async () => {
        if (await ask(title, message, okLabel, danger)) ref.current?.form?.requestSubmit();
      }}
    >
      {children}
    </button>
  );
}
