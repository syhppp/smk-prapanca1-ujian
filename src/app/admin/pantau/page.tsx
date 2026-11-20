import { requireRole } from "@/lib/auth";
import PageHead from "@/components/PageHead";
import PantauClient from "@/components/PantauClient";

export default async function PantauPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHead eyebrow="Pusat asesmen" title="Pantau ujian" sub="Aktivitas peserta diperbarui otomatis setiap 3 detik." />
      <PantauClient />
    </>
  );
}
