import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { bolehLihat, bukaLangsung } from "@/lib/materi";

/** A material's file, only for users allowed to see that material (siswa: own class). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Silakan login", { status: 401 });
  const { id } = await params;
  const b = await prisma.berkasMateri.findUnique({ where: { id }, include: { materi: { select: { guruId: true, kelas: true } } } });
  if (!b || !bolehLihat(user, b.materi)) return new Response("Tidak ditemukan", { status: 404 });
  const nama = encodeURIComponent(b.nama);
  return new Response(new Uint8Array(b.data), {
    headers: {
      "Content-Type": b.mime,
      "Content-Disposition": `${bukaLangsung(b.mime) ? "inline" : "attachment"}; filename*=UTF-8''${nama}`,
      "Content-Length": String(b.data.length),
      "X-Content-Type-Options": "nosniff",
      // the file is user content: never let it run script on this origin
      "Content-Security-Policy": "sandbox",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
