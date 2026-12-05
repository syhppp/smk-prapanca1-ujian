import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** Question image. Ids are unguessable; any logged-in user may load one. Cached on the phone so reloads cost no data. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("Silakan login", { status: 401 });
  const { id } = await params;
  const g = await prisma.gambar.findUnique({ where: { id } });
  if (!g) return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(g.data), {
    headers: {
      "Content-Type": g.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
      // an SVG opened directly could run script on this origin; still shows fine inside <img>
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}
