import { expect, test } from "vitest";
import { sanitizeHtml } from "@/lib/sanitize";

test("keeps safe formatting, tables and data: images", () => {
  const html = '<p><strong>Tebal</strong></p><table><tr><td>a</td></tr></table><img src="data:image/jpeg;base64,AAAA">';
  const out = sanitizeHtml(html);
  expect(out).toContain("<strong>Tebal</strong>");
  expect(out).toContain("<td>a</td>");
  expect(out).toContain('src="data:image/jpeg;base64,AAAA"');
});

test("strips scripts, handlers, remote images and javascript links", () => {
  const out = sanitizeHtml(
    '<script>alert(1)</script><img src="x" onerror="alert(1)"><img src="https://evil/x.png"><a href="javascript:alert(1)">k</a>',
  );
  expect(out).not.toContain("script");
  expect(out).not.toContain("onerror");
  expect(out).not.toContain("evil");
  expect(out).not.toContain("javascript:");
});
