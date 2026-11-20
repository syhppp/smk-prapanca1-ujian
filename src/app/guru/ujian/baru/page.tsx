import Link from "next/link";
import { daftarKelas } from "@/lib/guru";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import ExamForm from "../ExamForm";

export default async function BaruPage() {
  return (
    <div style={{ maxWidth: 820 }}>
      <PageHead eyebrow="Guru" title="Buat ujian baru" sub="Setelah dibuat, lanjutkan dengan mengimpor soal."
        right={<Link className="btn light sm" href="/guru"><Icon name="left" size="sm" /> Ujian saya</Link>} />
      <ExamForm kelasList={await daftarKelas()} />
    </div>
  );
}
