import { NextResponse } from "next/server";
import { sniffImageType } from "@/lib/image-sniff";

// Reads and checks the image in a multipart upload (field "file"). Shared by
// /api/upload and /api/site-images/[key].

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
// Multipart framing adds a little on top of the file itself.
const MAX_REQUEST_BYTES = MAX_UPLOAD_BYTES + 64 * 1024;
const tooLarge = () => NextResponse.json({ error: "Image must be 10 MB or smaller" }, { status: 413 });

export type ImageUpload = {
  formData: FormData;
  /** Base64 data URI, ready for cloudinary.uploader.upload. */
  dataUri: string;
  /** Most browsers can't display HEIC/HEIF (iPhone photos), so store those as JPEG. */
  isHeif: boolean;
};

export async function readImageUpload(
  request: Request,
): Promise<{ upload: ImageUpload; response: null } | { upload: null; response: NextResponse }> {
  // Reject oversized requests before formData() buffers the whole body.
  // Content-Length is client-supplied, so the post-parse size check below
  // still applies; this just avoids doing the work for honest large files.
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_REQUEST_BYTES) return { upload: null, response: tooLarge() };

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { upload: null, response: NextResponse.json({ error: "No file provided" }, { status: 400 }) };
  }
  if (file.size > MAX_UPLOAD_BYTES) return { upload: null, response: tooLarge() };

  // Trust the bytes, not the client's `file.type`. This also rejects SVG
  // (no raster signature), which could otherwise carry scripts.
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > MAX_UPLOAD_BYTES) return { upload: null, response: tooLarge() };
  const mimeType = sniffImageType(bytes);
  if (!mimeType) {
    return {
      upload: null,
      response: NextResponse.json(
        { error: "File must be a JPEG, PNG, WebP, AVIF, GIF, or HEIC image" },
        { status: 400 },
      ),
    };
  }

  return {
    upload: {
      formData,
      dataUri: `data:${mimeType};base64,${bytes.toString("base64")}`,
      isHeif: mimeType === "image/heic" || mimeType === "image/heif",
    },
    response: null,
  };
}
