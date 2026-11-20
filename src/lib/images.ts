/**
 * Move embedded data: images out of question html so the exam payload stays small;
 * they are served (and cached by the phone) from /api/gambar/<id>.
 */
export function extractDataImages(html: string, newId: () => string): { html: string; images: { id: string; mime: string; base64: string }[] } {
  const images: { id: string; mime: string; base64: string }[] = [];
  const out = html.replace(/src="data:(image\/[a-z+.-]+);base64,([^"]+)"/gi, (_m, mime: string, base64: string) => {
    const id = newId();
    images.push({ id, mime, base64 });
    return `src="/api/gambar/${id}"`;
  });
  return { html: out, images };
}
