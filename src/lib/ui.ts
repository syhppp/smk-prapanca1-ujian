// Client-only UI helpers: toast notifications and an in-page confirm dialog (replaces window.confirm).
// They build plain DOM so any client component can call them without a provider.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const svg = (d: string) => `<svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  ok: '<path d="M20 6 9 17l-5-5"/>',
  err: '<path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  warn: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
};

export function toast(msg: string, kind: "ok" | "err" | "warn" = "ok") {
  let box = document.getElementById("toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "toasts";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    document.body.append(box);
  }
  const t = document.createElement("div");
  t.className = `toast ${kind}`;
  t.innerHTML = `${svg(ICON[kind])}<span>${esc(msg)}</span>`;
  box.append(t);
  setTimeout(() => t.classList.add("out"), 2800);
  setTimeout(() => t.remove(), 3200);
}

/** Resolves true when the user confirms. Esc or a click outside cancels. */
export function ask(title: string, text: string, okLabel = "Ya, lanjutkan", danger = false): Promise<boolean> {
  return new Promise((res) => {
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<div class="card" role="alertdialog" aria-modal="true" aria-labelledby="askt"><h2 id="askt">${esc(title)}</h2><p class="mut" style="margin:6px 0 18px">${esc(text)}</p>
      <div class="row"><button type="button" class="btn light" data-a="0" style="flex:1">Batal</button><button type="button" class="btn ${danger ? "red" : ""}" data-a="1" style="flex:1">${esc(okLabel)}</button></div></div>`;
    const prev = document.activeElement as HTMLElement | null;
    const close = (v: boolean) => {
      m.remove();
      document.removeEventListener("keydown", key);
      prev?.focus?.();
      res(v);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && close(false);
    m.onclick = (e) => {
      if (e.target === m) return close(false);
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-a]");
      if (b) close(b.dataset.a === "1");
    };
    document.addEventListener("keydown", key);
    document.body.append(m);
    m.querySelector<HTMLButtonElement>('[data-a="1"]')!.focus();
  });
}
