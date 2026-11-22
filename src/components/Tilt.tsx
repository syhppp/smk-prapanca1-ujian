"use client";

import { useRef } from "react";

/** A section that leans a few degrees toward the mouse (sets --rx/--ry; CSS does the 3D). Touch and reduced motion stay flat. */
export default function Tilt({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  const set = (rx: number, ry: number) => {
    ref.current?.style.setProperty("--rx", `${rx}deg`);
    ref.current?.style.setProperty("--ry", `${ry}deg`);
  };
  return (
    <section
      ref={ref}
      className={className}
      {...rest}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const r = e.currentTarget.getBoundingClientRect();
        set(((e.clientY - r.top) / r.height - 0.5) * -5, ((e.clientX - r.left) / r.width - 0.5) * 7);
      }}
      onPointerLeave={() => set(0, 0)}
    >
      {children}
    </section>
  );
}
