import { requireRole } from "@/lib/auth";
import HasilView from "@/components/HasilView";

export const dynamic = "force-dynamic";

export default async function AdminHasil({ searchParams }: { searchParams: Promise<{ ujian?: string; q?: string }> }) {
  await requireRole("ADMIN");
  const { ujian, q } = await searchParams;
  return <HasilView ujian={ujian} q={q} title="Hasil & penilaian" />;
}
