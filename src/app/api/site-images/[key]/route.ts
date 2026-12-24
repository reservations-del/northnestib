import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { cloudinary } from "@/lib/cloudinary";
import { readImageUpload } from "@/lib/image-upload";
import { parseAlt } from "@/lib/images";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";
import {
  SiteImagesError,
  assertWritable,
  destroySiteAsset,
  fetchSlot,
  newPublicId,
  resetSlot,
  saveSlot,
} from "@/lib/site-images";

// One website image slot, edited through the website's own API (see
// src/lib/site-images.ts):
//
//   POST   multipart { file, alt? }  upload a new photo and put it live
//   PATCH  JSON { alt }              change a custom photo's alt text
//   DELETE                            reset the slot to the website's default
//
// Every write cleans up the Cloudinary asset it replaced.

type RouteContext = { params: Promise<{ key: string }> };

// Slot keys look like "home.step-1"; anything else is refused before it can
// reach a Cloudinary public_id or the website's URL.
const SLOT_KEY = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

function failure(err: unknown) {
  if (err instanceof SiteImagesError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  throw err;
}

async function guard(request: NextRequest, kind: "upload" | "write", params: RouteContext["params"]) {
  const limited = await enforceRateLimit(kind, clientIp(request));
  if (limited) return { response: limited } as const;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return { response: crossOrigin } as const;

  const { user, response } = await requireApiUser();
  if (response) return { response } as const;

  const { key } = await params;
  if (!SLOT_KEY.test(key)) {
    return { response: NextResponse.json({ error: "Unknown image slot" }, { status: 404 }) } as const;
  }
  return { user, key, response: null } as const;
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const g = await guard(request, "upload", params);
  if (g.response) return g.response;
  const { user, key } = g;

  const { upload, response: invalid } = await readImageUpload(request);
  if (invalid) return invalid;

  const alt = parseAlt(upload.formData.get("alt"));
  if (alt === null) return NextResponse.json({ error: "Alt text is too long" }, { status: 400 });

  try {
    assertWritable();
    const slot = await fetchSlot(key);

    const result = await cloudinary.uploader.upload(upload.dataUri, {
      public_id: newPublicId(key),
      resource_type: "image",
      overwrite: false,
      ...(upload.isHeif && { format: "jpg" }),
    });

    let saved;
    try {
      saved = await saveSlot(key, {
        imageUrl: result.secure_url,
        publicId: result.public_id,
        alt: slot.usesAlt ? alt : "",
        width: result.width ?? null,
        height: result.height ?? null,
        updatedBy: user.email ?? user.name ?? null,
      });
    } catch (err) {
      // The website refused it, so don't leave the upload behind.
      await destroySiteAsset(result.public_id);
      throw err;
    }
    await destroySiteAsset(saved.replacedPublicId);

    const warning =
      result.width && result.width < slot.minWidth
        ? `This photo is ${result.width}px wide. ${slot.minWidth}px or wider is recommended, or it may look soft on large screens.`
        : null;
    return NextResponse.json({ slot: saved.slot, warning });
  } catch (err) {
    return failure(err);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const g = await guard(request, "write", params);
  if (g.response) return g.response;
  const { user, key } = g;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON" }, { status: 400 });
  }
  const alt = parseAlt((body as { alt?: unknown } | null)?.alt);
  if (alt === null) return NextResponse.json({ error: "Alt text is too long" }, { status: 400 });

  try {
    const slot = await fetchSlot(key);
    if (!slot.override) {
      return NextResponse.json({ error: "Upload a photo before setting its alt text" }, { status: 409 });
    }
    if (!slot.usesAlt) {
      return NextResponse.json({ error: "This image doesn't use alt text" }, { status: 400 });
    }
    // Same image and public_id, so the website reports nothing to clean up.
    const { imageUrl, publicId, width, height } = slot.override;
    const saved = await saveSlot(key, {
      imageUrl,
      publicId,
      alt,
      width,
      height,
      updatedBy: user.email ?? user.name ?? null,
    });
    return NextResponse.json({ slot: saved.slot });
  } catch (err) {
    return failure(err);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const g = await guard(request, "write", params);
  if (g.response) return g.response;

  try {
    const saved = await resetSlot(g.key);
    await destroySiteAsset(saved.replacedPublicId);
    return NextResponse.json({ slot: saved.slot });
  } catch (err) {
    return failure(err);
  }
}
