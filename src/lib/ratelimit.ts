import prisma from "@/lib/db";

/**
 * true = allowed. Fixed window counter stored in the RateLimit table.
 * Every step is one conditional UPDATE/INSERT, so many parallel requests cannot all pass a read-then-write check
 * (that race let a student try hundreds of Password Keluar guesses at once).
 */
export async function checkRateLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const now = new Date();
  const naik = () =>
    prisma.rateLimit.updateMany({ where: { key, resetAt: { gt: now }, count: { lt: max } }, data: { count: { increment: 1 } } });
  if ((await naik()).count) return true;
  const baru = { count: 1, resetAt: new Date(now.getTime() + windowMs) };
  // expired window: only one of the parallel requests wins the reset
  if ((await prisma.rateLimit.updateMany({ where: { key, resetAt: { lte: now } }, data: baru })).count) return true;
  try {
    await prisma.rateLimit.create({ data: { key, ...baru } });
    return true;
  } catch (e) {
    if ((e as { code?: string }).code !== "P2002") throw e;
    return (await naik()).count > 0; // another request created the row first
  }
}
