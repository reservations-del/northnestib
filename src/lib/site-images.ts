import { cloudinary } from "@/lib/cloudinary";
import type { SiteImageSlot } from "@/lib/site-image-sections";

// Client for the website's site-images API (uness/dashboard/ARCHITECTURE.md §6).
// The website owns the `site_images` table; the dashboard writes it only
// through PUT/DELETE /api/site-images/:key, which validate the URL and
// refresh every page. Those calls carry SITE_IMAGES_API_TOKEN, so they run
// here on the server only, never from the browser.

// Cloudinary folder for site images. Cleanup only ever deletes assets under
// it, so a photo shared with a journey or article is never removed by mistake.
export const SITE_IMAGE_PREFIX = "northnest/site/";

export class SiteImagesError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Per-field messages from a rejected bulk write (site text). */
    readonly errors?: Record<string, string>,
  ) {
    super(message);
  }
}

function websiteUrl(): string {
  const url = process.env.WEBSITE_URL?.trim().replace(/\/+$/, "");
  if (!url) throw new SiteImagesError("WEBSITE_URL is not set, so the dashboard can't reach the website.", 503);
  return url;
}

function token(): string {
  const value = process.env.SITE_IMAGES_API_TOKEN?.trim();
  if (!value) throw new SiteImagesError("SITE_IMAGES_API_TOKEN is not set, so the website can't be edited.", 503);
  return value;
}

// Throws the setup error before any work (e.g. a Cloudinary upload) is done.
export function assertWritable(): void {
  websiteUrl();
  token();
}

// Shared with the site-text client (src/lib/site-text.ts): same website, same token.
export async function callWebsite<T>(path: string, init?: RequestInit & { auth?: boolean }): Promise<T> {
  const { auth, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(`${websiteUrl()}${path}`, {
      ...rest,
      cache: "no-store",
      headers: {
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...(auth ? { Authorization: `Bearer ${token()}` } : {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    if (err instanceof SiteImagesError) throw err;
    throw new SiteImagesError("Couldn't reach the website. Check WEBSITE_URL and that the site is up.", 502);
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string; errors?: Record<string, string> };
  if (!res.ok) {
    const message =
      res.status === 401
        ? "The website rejected the dashboard's token. SITE_IMAGES_API_TOKEN must match on both apps."
        : (body.error ?? `The website returned ${res.status}.`);
    throw new SiteImagesError(message, res.status === 401 ? 502 : res.status, body.errors);
  }
  return body as T;
}

export type SiteImagesManifest = { cloudName: string; groups: string[]; slots: SiteImageSlot[] };
type WriteResult = { ok: true; slot: SiteImageSlot; replacedPublicId: string | null };

// The website makes its built-in defaults absolute with its own configured
// address, which can differ from where the dashboard actually reaches it
// (e.g. a local site on another port). Re-anchor them on WEBSITE_URL so the
// previews always load; custom images are already absolute Cloudinary URLs.
function anchored(slot: SiteImageSlot): SiteImageSlot {
  const defaultUrl = slot.default ? new URL(slot.default, `${websiteUrl()}/`).toString() : null;
  return { ...slot, defaultUrl, currentUrl: slot.override ? slot.currentUrl : defaultUrl };
}

export async function fetchManifest(): Promise<SiteImagesManifest> {
  const manifest = await callWebsite<SiteImagesManifest>("/api/site-images");
  return { ...manifest, slots: manifest.slots.map(anchored) };
}

export async function fetchSlot(key: string): Promise<SiteImageSlot> {
  return anchored((await callWebsite<{ slot: SiteImageSlot }>(`/api/site-images/${encodeURIComponent(key)}`)).slot);
}

export async function saveSlot(
  key: string,
  body: {
    imageUrl: string;
    publicId: string | null;
    alt: string;
    width: number | null;
    height: number | null;
    updatedBy: string | null;
  },
): Promise<WriteResult> {
  const result = await callWebsite<WriteResult>(`/api/site-images/${encodeURIComponent(key)}`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify(body),
  });
  return { ...result, slot: anchored(result.slot) };
}

export async function resetSlot(key: string): Promise<WriteResult> {
  const result = await callWebsite<WriteResult>(`/api/site-images/${encodeURIComponent(key)}`, { method: "DELETE", auth: true });
  return { ...result, slot: anchored(result.slot) };
}

// Deletes a replaced asset from Cloudinary, best effort: a failure only
// leaves an unused file behind, so it's logged rather than surfaced.
export async function destroySiteAsset(publicId: string | null | undefined): Promise<void> {
  if (!publicId || !publicId.startsWith(SITE_IMAGE_PREFIX)) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
  } catch (err) {
    console.error("[site-images] Cloudinary cleanup failed for", publicId, err);
  }
}

// Fresh public_id per upload (e.g. northnest/site/home/step-1_1759140000000),
// so CDN caches never serve the previous photo.
export function newPublicId(key: string): string {
  return `${SITE_IMAGE_PREFIX}${key.replaceAll(".", "/")}_${Date.now()}`;
}
