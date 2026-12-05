-- CreateTable
CREATE TABLE "Materi" (
    "id" TEXT NOT NULL,
    "guruId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "mapel" TEXT NOT NULL,
    "kelas" TEXT[],
    "isi" TEXT NOT NULL DEFAULT '',
    "tautan" TEXT[],
    "dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Materi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BerkasMateri" (
    "id" TEXT NOT NULL,
    "materiId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "BerkasMateri_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Materi_mapel_idx" ON "Materi"("mapel");

-- CreateIndex
CREATE INDEX "BerkasMateri_materiId_idx" ON "BerkasMateri"("materiId");

-- AddForeignKey
ALTER TABLE "Materi" ADD CONSTRAINT "Materi_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BerkasMateri" ADD CONSTRAINT "BerkasMateri_materiId_fkey" FOREIGN KEY ("materiId") REFERENCES "Materi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

