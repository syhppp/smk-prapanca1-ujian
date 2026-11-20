import { requireRole } from "@/lib/auth";
import { examCards } from "@/lib/pantau";
import ExamGrid from "@/components/ExamGrid";
import PageHead from "@/components/PageHead";

export const dynamic = "force-dynamic";

export default async function AdminUjianPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHead eyebrow="Pusat asesmen" title="Daftar ujian" sub="Kelola penilaian tengah dan akhir semester dari awal hingga selesai." />
      <ExamGrid exams={await examCards()} admin />
    </>
  );
}
