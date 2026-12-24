import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { cloudinary } from "@/lib/cloudinary";
import { readImageUpload } from "@/lib/image-upload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit("upload", clientIp(request));
  if (limited) return limited;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const { response } = await requireApiUser();
  if (response) return response;

  const { upload, response: invalid } = await readImageUpload(request);
  if (invalid) return invalid;

  // Only known folders; anything else falls back to experiences.
  const FOLDERS: Record<string, string> = {
    journeys: "northnest-db/journeys",
    journal: "northnest-db/journal",
    escapes: "northnest-db/escapes",
  };
  const requested = upload.formData.get("folder");
  const folder = (typeof requested === "string" && Object.hasOwn(FOLDERS, requested) && FOLDERS[requested]) || "northnest-db/experiences";
  const result = await cloudinary.uploader.upload(upload.dataUri, {
    folder,
    resource_type: "image",
    ...(upload.isHeif && { format: "jpg" }),
  });

  return NextResponse.json({
    url: result.secure_url,
    publicId: result.public_id,
  });
}
