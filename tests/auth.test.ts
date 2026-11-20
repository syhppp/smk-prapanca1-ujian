import { expect, test, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));

import { hashPassword, verifyPassword } from "@/lib/auth";

test("hash and verify password", async () => {
  const h = await hashPassword("mthx6345");
  expect(h).not.toBe("mthx6345");
  expect(await verifyPassword("mthx6345", h)).toBe(true);
  expect(await verifyPassword("salah", h)).toBe(false);
});
