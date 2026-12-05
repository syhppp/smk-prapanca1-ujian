/** Numbering format of one Word list paragraph. `key` identifies the list (numId:level). */
export type ListFormat = { marker: "number" | "letter" | "unknown"; key: string };

/** One paragraph-level unit of an imported file. `list` is set for Word auto-numbered list items. */
export type Block = { text: string; html: string; list?: ListFormat };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function blocksFromTxt(txt: string): Block[] {
  return txt
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => ({ text: l.trim(), html: `<p>${esc(l.trim())}</p>` }));
}

/**
 * Turn mammoth HTML into blocks. Must run where DOMParser exists (browser, or happy-dom in tests).
 * `formats` (from listFormatsFromDocx) gives each <li>, in document order, its real numbering format.
 */
export function blocksFromDocxHtml(html: string, formats: ListFormat[] = []): Block[] {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  // a Word hyperlink may be javascript:; the preview renders this html unsanitized, and saved soal drop links anyway
  doc.body.querySelectorAll("a").forEach((a) => a.replaceWith(...Array.from(a.childNodes)));
  // formats are matched by position; if counts differ they would shift, so fall back to context
  if (formats.length !== doc.body.querySelectorAll("li").length) formats = [];
  const out: Block[] = [];
  let listId = 0;
  let liIndex = 0;

  const push = (el: Element, wrap: boolean, list?: ListFormat) => {
    const text = (el.textContent ?? "").trim();
    const hasMedia = !!el.querySelector("img, table") || el.tagName === "TABLE";
    if (!text && !hasMedia) return;
    // a table/image-only block has empty text so the parser appends it to the current question/option
    out.push({ text: el.tagName === "TABLE" ? "" : text, html: wrap ? `<p>${el.innerHTML}</p>` : el.outerHTML, list });
  };

  const walkList = (ol: Element) => {
    const id = ++listId;
    const type = (ol.getAttribute("type") ?? "").toLowerCase();
    for (const li of Array.from(ol.children)) {
      if (li.tagName !== "LI") continue;
      const nested = Array.from(li.children).filter((c) => c.tagName === "OL" || c.tagName === "UL");
      nested.forEach((n) => n.remove());
      const f: ListFormat = formats[liIndex++] ?? {
        marker: type === "a" ? "letter" : type === "1" ? "number" : "unknown",
        key: `ol${id}`,
      };
      push(li, true, f);
      nested.forEach(walkList);
    }
  };

  for (const el of Array.from(doc.body.children)) {
    if (el.tagName === "OL" || el.tagName === "UL") walkList(el);
    else if (el.tagName === "P" && el.querySelector("br")) {
      // Word soft line breaks (Shift+Enter): soal, pilihan, and kunci typed in one paragraph are separate lines
      for (const part of el.innerHTML.split(/<br\s*\/?>/i)) {
        const p = doc.createElement("p");
        p.innerHTML = part;
        push(p, false);
      }
    } else push(el, false);
  }
  return out;
}
