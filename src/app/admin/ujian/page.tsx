import { requireRole } from "@/lib/auth";
import { examCards } from "@/lib/pantau";
import ExamGrid from "@/components/ExamGrid";
import PageHead from "@/components/PageHead";

export const dynamic = "force-dynamic";

export default async function AdminUjianPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHead title="Daftar ujian" sub="Semua ujian STS dan SAS, dikelompokkan menurut jadwal." />
      <ExamGrid exams={await examCards()} admin />
    </>
  );
}
