import prisma from "@/lib/db";
import { bolehSimpanJawaban, MAKS_ESAI } from "@/lib/attempt";
import { json, readJson, siswaApi } from "@/lib/exam-access";
import { terkunciSejak } from "@/lib/violations";

type Item = { questionId: string; pilihan?: string | null; teks?: string | null; ragu?: boolean };

export async function POST(req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { attempt } = ctx;
  if (!attempt) return json({ ok: false, alasan: "belum_mulai" });
  if (attempt.status === "DIPUTUS") return json({ ok: false, alasan: "diputus" });
  if (attempt.status === "SELESAI") return json({ ok: false, alasan: "selesai" });
  const now = new Date();
  if (!bolehSimpanJawaban(attempt, now)) {
    // locked: still accept answers queued just before the student left the page
    if (!attempt.terkunci || !bolehSimpanJawaban(attempt, now, await terkunciSejak(attempt.id)))
      return json({ ok: false, alasan: attempt.terkunci ? "terkunci" : "waktu_habis" });
  }

  const { items } = await readJson<{ items: Item[] }>(req);
  if (!Array.isArray(items) || items.length > 200) return json({ ok: false, alasan: "data_tidak_valid" }, 400);
  // never store a cut-off essay as if it were saved: the client caps the textarea at the same length
  if (items.some((i) => typeof i.teks === "string" && i.teks.length > MAKS_ESAI)) return json({ ok: false, alasan: "terlalu_panjang" }, 400);
  const questions = await prisma.question.findMany({ where: { examId, id: { in: items.map((i) => String(i.questionId)) } } });
  const byId = new Map(questions.map((q) => [q.id, q]));

  const ops = [];
  for (const it of items) {
    const q = byId.get(String(it.questionId));
    if (!q) continue;
    const opts = (q.options ?? []) as { huruf: string }[];
    const pilihan = q.jenis === "PG" && opts.some((o) => o.huruf === it.pilihan) ? String(it.pilihan) : null;
    const teks = q.jenis === "ESAI" && typeof it.teks === "string" ? it.teks : null;
    // a saved essay drops any earlier mark (marking is only allowed once final, this is the second guard)
    const data = { pilihan, teks, ragu: !!it.ragu, ...(q.jenis === "ESAI" && { koreksi: null }) };
    ops.push(
      prisma.answer.upsert({
        where: { attemptId_questionId: { attemptId: attempt.id, questionId: q.id } },
        update: data,
        create: { attemptId: attempt.id, questionId: q.id, ...data },
      }),
    );
  }
  await prisma.$transaction(ops);
  return json({ ok: true });
}
