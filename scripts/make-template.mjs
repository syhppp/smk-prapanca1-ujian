// Generates public/template-soal.docx and public/template-soal.txt (run once: node scripts/make-template.mjs).
import { Document, Packer, Paragraph } from "docx";
import { writeFileSync } from "node:fs";

const lines = [
  "1. Ibu kota Indonesia adalah ...",
  "A. Bandung",
  "B. Jakarta",
  "C. Surabaya",
  "D. Medan",
  "E. Makassar",
  "Jawaban : B",
  "",
  "2. Hasil dari 12 x 12 adalah ...",
  "A. 124",
  "B. 132",
  "C. 144",
  "D. 154",
  "Jawaban : C",
  "",
  "3. Jelaskan proses fotosintesis!",
];

const doc = new Document({ sections: [{ children: lines.map((text) => new Paragraph({ text })) }] });
writeFileSync("public/template-soal.docx", await Packer.toBuffer(doc));
writeFileSync("public/template-soal.txt", lines.join("\r\n") + "\r\n");
console.log("Template dibuat di public/");
