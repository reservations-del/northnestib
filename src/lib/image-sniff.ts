// Detects the real image format from file bytes, independent of the
// client-supplied MIME type (which is just a string the browser guessed,
// and which any client can set to whatever it likes). Only raster formats
// are accepted; SVG is deliberately excluded because it can carry scripts.

export type SniffedImageType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/avif"
  | "image/gif"
  | "image/heic"
  | "image/heif";

// HEIF brands (iPhone photos are "heic"); "mif1"/"msf1" are generic HEIF
// and only count when no AVIF brand is present.
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis"]);
const HEIF_BRANDS = new Set(["mif1", "msf1"]);

export const SNIFF_BYTES = 32; // enough for every signature below

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

export function sniffImageType(bytes: Uint8Array): SniffedImageType | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // GIF: "GIF87a" / "GIF89a"
  const gif = ascii(bytes, 0, 6);
  if (gif === "GIF87a" || gif === "GIF89a") return "image/gif";

  // WebP: "RIFF" .... "WEBP"
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "image/webp";

  // AVIF / HEIC / HEIF: ISO-BMFF "ftyp" box at offset 4. The major brand
  // is at 8; compatible brands follow the minor version.
  if (ascii(bytes, 4, 4) === "ftyp") {
    const brands = [ascii(bytes, 8, 4)];
    for (let offset = 16; offset + 4 <= bytes.length; offset += 4) brands.push(ascii(bytes, offset, 4));
    if (brands.some((b) => b === "avif" || b === "avis")) return "image/avif";
    if (brands.some((b) => HEIC_BRANDS.has(b))) return "image/heic";
    if (brands.some((b) => HEIF_BRANDS.has(b))) return "image/heif";
  }

  return null;
}
