import { JENIS_PELANGGARAN, type JenisPelanggaran } from "@/lib/attempt";
import { json, readJson, siswaApi } from "@/lib/exam-access";
import { catatPelanggaran } from "@/lib/violations";

/** Also receives navigator.sendBeacon (text body) from beforeunload. */
export async function POST(req: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const ctx = await siswaApi(examId);
  if (ctx instanceof Response) return ctx;
  const { attempt } = ctx;
  const { jenis } = await readJson<{ jenis: JenisPelanggaran }>(req);
  // password_salah is only logged by the server itself (buka-kunci)
  if (!jenis || !JENIS_PELANGGARAN.includes(jenis) || jenis === "password_salah") return json({ error: "jenis tidak valid" }, 400);
  if (!attempt || attempt.status !== "BERJALAN") return json({ terkunci: false });
  return json({ terkunci: await catatPelanggaran(attempt, jenis) });
}
