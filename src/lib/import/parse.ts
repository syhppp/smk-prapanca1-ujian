import type { Block } from "./blocks";

export type ParsedQuestion = {
  nomor: number;
  jenis: "PG" | "ESAI";
  html: string;
  options: { huruf: string; html: string }[];
  kunci: string | null;
  errors: string[];
};

const NUM = /^\s*(\d+)\s*[.)]\s*/;
const OPT = /^\s*([A-Ea-e])\s*[.)]\s*/;
// "Jawaban : B" is enough; text after the letter ("B. isi pilihan") is tolerated and ignored.
const KEY = /^\s*(?:kunci\s+)?(?:jawaban|kunci)\s*[:：]\s*([A-Za-z])(?:\s*[.):\-–].*)?\s*$/i;
const LETTERS = "ABCDE";

/** Remove a leading marker like "1. " or "A) " from the first text inside the html. */
const stripMarker = (html: string, re: RegExp) =>
  html.replace(new RegExp(`^((?:\\s*<[^>]+>)*)${re.source.slice(1)}`), "$1");

type Q = ParsedQuestion & { listKey?: string };

export function parseQuestions(blocks: Block[]): ParsedQuestion[] {
  const qs: Q[] = [];
  let q: Q | null = null;
  let expected = 1;

  const start = (b: Block, html: string) => {
    q = { nomor: expected++, jenis: "ESAI", html, options: [], kunci: null, errors: [], listKey: b.list?.key };
    qs.push(q);
  };
  const addOption = (cur: Q, html: string) => cur.options.push({ huruf: LETTERS[cur.options.length], html });
  const append = (cur: Q, html: string) => {
    const last = cur.options.at(-1);
    if (last) last.html += html;
    else cur.html += html;
  };
  // A question is "complete" when the next numbered line may start a new one.
  const complete = (cur: Q | null) => !cur || cur.kunci !== null || cur.options.length === 0;

  for (const b of blocks) {
    const cur = q as Q | null;
    const m = b.text.match(NUM);
    const o = b.text.match(OPT);
    const k = b.text.match(KEY);

    // A key line is a key even when Word auto-numbered it as a list item.
    if (k && cur) {
      cur.kunci = k[1].toUpperCase();
      continue;
    }

    // A key line is a key even when Word auto-numbered it as a list item.
    if (k && cur) {
      cur.kunci = k[1].toUpperCase();
      continue;
    }

    if (b.list) {
      // Word auto-numbering: the marker is not in the text; use its format and which list it belongs to.
      const { marker, key } = b.list;
      const optionOpen = !!cur && cur.kunci === null && cur.options.length < LETTERS.length;
      if (marker === "letter") {
        if (optionOpen) addOption(cur!, b.html);
        else if (cur) append(cur, b.html);
      } else if (marker === "number") {
        // same list as the current question → next question; a different numbered list → statements inside the question
        const newQ = !cur || (cur.listKey ? cur.listKey === key || cur.kunci !== null : complete(cur));
        if (newQ) start(b, b.html);
        else append(cur!, b.html);
      } else {
        // shortcut: unknown format (style-based numbering) — guess from context; preview shows mistakes.
        if (cur && cur.listKey !== key && optionOpen) addOption(cur, b.html);
        else start(b, b.html);
      }
      continue;
    }

    if (m && Number(m[1]) === expected && complete(cur)) start(b, stripMarker(b.html, NUM));
    else if (k && cur) cur.kunci = k[1].toUpperCase();
    else if (o && cur && cur.kunci === null && o[1].toUpperCase() === LETTERS[cur.options.length])
      addOption(cur, stripMarker(b.html, OPT));
    else if (cur) append(cur, b.html);
    // text before the first question is ignored
  }

  return qs.map(({ listKey: _listKey, ...x }) => {
    if (x.options.length) {
      x.jenis = "PG";
      if (x.options.length < 2) x.errors.push("Minimal 2 pilihan");
      if (!x.kunci) x.errors.push("Kunci jawaban tidak ditemukan");
      else if (!x.options.some((op) => op.huruf === x.kunci)) x.errors.push(`Kunci ${x.kunci} tidak ada di pilihan`);
    } else if (x.kunci) {
      x.errors.push("Ada kunci tanpa pilihan");
      x.kunci = null;
    }
    return x;
  });
}
