// Shared validation for uploaded images: every stored image is a Cloudinary
// asset (url + publicId, set together) with optional alt text, and a gallery
// is an ordered JSON list of those.

export const CLOUDINARY_URL = /^https:\/\/res\.cloudinary\.com\//;

export const MAX_ALT = 300;
export const MAX_GALLERY = 30;

export type GalleryImage = { url: string; publicId: string; alt: string };

// Either both image fields are set (to a Cloudinary asset) or both are null.
export function imagePair(
  url: unknown,
  publicId: unknown,
): { url: string | null; publicId: string | null } | null {
  if (url == null && publicId == null) return { url: null, publicId: null };
  if (
    typeof url !== "string" ||
    typeof publicId !== "string" ||
    url.length > 2048 ||
    publicId.length > 500 ||
    !CLOUDINARY_URL.test(url)
  ) {
    return null;
  }
  return { url, publicId };
}

// Alt text: optional, single line, trimmed.
export function parseAlt(value: unknown): string | null {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > MAX_ALT) return null;
  return value.replace(/\s+/g, " ").trim();
}

export function parseGallery(value: unknown): { ok: true; value: GalleryImage[] } | { ok: false; error: string } {
  if (value == null) return { ok: true, value: [] };
  if (!Array.isArray(value) || value.length > MAX_GALLERY) {
    return { ok: false, error: `gallery is malformed or has more than ${MAX_GALLERY} images` };
  }
  const out: GalleryImage[] = [];
  for (const [i, raw] of value.entries()) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: `Gallery image ${i + 1} is malformed` };
    const r = raw as Record<string, unknown>;
    const pair = imagePair(r.url, r.publicId);
    if (!pair || !pair.url || !pair.publicId) {
      return { ok: false, error: `Gallery image ${i + 1} must be a Cloudinary URL with its publicId` };
    }
    const alt = parseAlt(r.alt);
    if (alt === null) return { ok: false, error: `Gallery image ${i + 1}: alt text is too long` };
    out.push({ url: pair.url, publicId: pair.publicId, alt });
  }
  return { ok: true, value: out };
}

// Reads a stored gallery column. Writes are validated; this only guards
// against a malformed row taking a page down.
export function readGallery(value: unknown): GalleryImage[] {
  const parsed = parseGallery(value);
  return parsed.ok ? parsed.value : [];
}
