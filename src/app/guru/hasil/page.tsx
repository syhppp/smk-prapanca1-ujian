import { requireRole } from "@/lib/auth";
import HasilView from "@/components/HasilView";

export const dynamic = "force-dynamic";

export default async function GuruHasil({ searchParams }: { searchParams: Promise<{ ujian?: string; q?: string }> }) {
  const user = await requireRole("GURU", "ADMIN");
  const { ujian, q } = await searchParams;
  return <HasilView guruId={user.role === "GURU" ? user.id : undefined} ujian={ujian} q={q} title="Hasil & koreksi" />;
}
