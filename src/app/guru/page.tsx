import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { examCards } from "@/lib/pantau";
import ExamGrid from "@/components/ExamGrid";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";

export const dynamic = "force-dynamic";

export default async function GuruHome() {
  const user = await requireRole("GURU", "ADMIN");
  return (
    <>
      <PageHead eyebrow="Guru" title="Ujian saya" sub="Siapkan soal, koreksi esai, dan unduh nilai."
        right={<Link className="btn" href="/guru/ujian/baru"><Icon name="plus" size="sm" /> Buat ujian</Link>} />
      <ExamGrid exams={await examCards(user.role === "GURU" ? user.id : undefined)} admin={false} />
    </>
  );
}
