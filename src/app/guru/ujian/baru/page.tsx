import { daftarKelas } from "@/lib/guru";
import ExamForm from "../ExamForm";

export default async function BaruPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Buat ujian</h1>
      <ExamForm kelasList={await daftarKelas()} />
    </div>
  );
}
