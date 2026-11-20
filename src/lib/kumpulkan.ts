/**
 * Finish an attempt only after every queued answer reached the server; otherwise answers made offline
 * would be rejected forever once the attempt is SELESAI. "tertunda" = still waiting for signal.
 */
export async function kumpulkan(
  flush: () => Promise<boolean>,
  kirimSelesai: () => Promise<{ status?: string }>,
  { tries = 3, delayMs = 1500 } = {},
): Promise<string> {
  for (let i = 0; i < tries; i++) {
    if (await flush()) {
      const d = await kirimSelesai();
      return d.status ?? "tertunda";
    }
    if (i < tries - 1) await new Promise((r) => setTimeout(r, delayMs));
  }
  return "tertunda";
}
