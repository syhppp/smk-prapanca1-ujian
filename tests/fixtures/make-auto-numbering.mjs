import { Document, Packer, Paragraph, ImageRun, AlignmentType, LevelFormat } from "docx";
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
// 20x10 red PNG
function png(w, h) {
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w * 3 + 1) + 1 + x * 3] = 255;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const num = (ref, fmt) => ({ reference: ref, levels: [{ level: 0, format: fmt, text: fmt === LevelFormat.DECIMAL ? "%1." : "%1.", alignment: AlignmentType.START }] });
const doc = new Document({
  numbering: { config: [num("soal", LevelFormat.DECIMAL), num("opsi1", LevelFormat.UPPER_LETTER), num("opsi2", LevelFormat.UPPER_LETTER)] },
  sections: [{ children: [
    new Paragraph({ text: "Gambar mana yang berwarna merah?", numbering: { reference: "soal", level: 0 } }),
    new Paragraph({ text: "Biru", numbering: { reference: "opsi1", level: 0 } }),
    new Paragraph({ children: [new ImageRun({ type: "png", data: png(20, 10), transformation: { width: 40, height: 20 } })], numbering: { reference: "opsi1", level: 0 } }),
    new Paragraph({ text: "Jawaban : B" }),
    new Paragraph({ text: "Sebutkan tiga warna primer!", numbering: { reference: "soal", level: 0 } }),
  ] }],
});
writeFileSync(process.argv[2], await Packer.toBuffer(doc));
