import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { daftarKelas, mapelSaya } from "@/lib/guru";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import MateriForm from "../MateriForm";

export default async function MateriBaru() {
  const user = await requireRole("GURU", "ADMIN");
  const [kelasList, mapel] = await Promise.all([daftarKelas(), mapelSaya(user.id)]);
  return (
    <div style={{ maxWidth: 820 }}>
      <PageHead title="Buat materi" sub="Isi teks, tautan, dan file sekaligus. File bisa ditambah lagi nanti."
        right={<Link className="btn light sm" href="/guru/materi"><Icon name="left" size="sm" /> Materi</Link>} />
      <MateriForm kelasList={kelasList} mapelList={mapel} />
    </div>
  );
}

