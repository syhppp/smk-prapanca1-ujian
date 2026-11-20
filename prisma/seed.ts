import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) throw new Error("Isi ADMIN_USERNAME dan ADMIN_PASSWORD di .env");
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { username },
    update: { passwordHash, role: "ADMIN" },
    create: { nama: "Administrator", username, passwordHash, role: "ADMIN" },
  });
  console.log(`Admin "${username}" siap.`);
}

main().finally(() => prisma.$disconnect());
