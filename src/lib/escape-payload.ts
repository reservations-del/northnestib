import type { ShortEscape } from "@/generated/prisma";
import { STATES } from "@/lib/experience-options";
import { imagePair, parseAlt, parseGallery, readGallery, type GalleryImage } from "@/lib/images";

// Shape the Short Escape form and the /api/escapes endpoints exchange.
// Coordinates travel as strings ("" = not set) so the form can hold
// half-typed values; they're parsed and range-checked here.

export type EscapePayload = {
  name: string;
  state: string;
  district: string;
  locationName: string;
  latitude: string;
  longitude: string;
  activities: string[];
  description: string;
  durationLabel: string;
  priceLabel: string;
  coverImageUrl: string | null;
  coverImagePublicId: string | null;
  coverImageAlt: string;
  gallery: GalleryImage[];
  published: boolean;
};

export const emptyEscapePayload = (): EscapePayload => ({
  name: "",
  state: "",
  district: "",
  locationName: "",
  latitude: "",
  longitude: "",
  activities: [],
  description: "",
  durationLabel: "",
  priceLabel: "",
  coverImageUrl: null,
  coverImagePublicId: null,
  coverImageAlt: "",
  gallery: [],
  published: false,
});

// Pulls coordinates out of a pasted Google Maps link (or a plain
// "26.14, 91.73"). Handles the common link shapes: /@lat,lng,zoom,
// ?q=lat,lng / ?ll= / ?query=, and place links' !3dLAT!4dLNG.
export function coordsFromMapsText(text: string): { latitude: number; longitude: number } | null {
  let t = text.trim();
  try {
    t = decodeURIComponent(t);
  } catch {
    // Not URL-encoded (e.g. a stray "%"); match the raw text.
  }
  const num = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
  const patterns = [
    new RegExp(String.raw`!3d${num}!4d${num}`),
    new RegExp(String.raw`[?&](?:q|ll|query|destination)=${num},\s*${num}`),
    new RegExp(String.raw`@${num},${num}`),
    new RegExp(String.raw`^${num}\s*,\s*${num}$`),
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (!m) continue;
    const latitude = Number(m[1]);
    const longitude = Number(m[2]);
    if (validLatitude(latitude) && validLongitude(longitude)) return { latitude, longitude };
  }
  return null;
}

const validLatitude = (n: number) => Number.isFinite(n) && n >= -90 && n <= 90;
const validLongitude = (n: number) => Number.isFinite(n) && n >= -180 && n <= 180;

const MAX_TEXT = 20_000;
const MAX_SHORT = 500;
const MAX_LIST = 100;

function str(value: unknown, max: number): string | null {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > max) return null;
  return value;
}

function strList(value: unknown, max = MAX_SHORT): string[] | null {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_LIST) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || item.length > max) return null;
    const trimmed = item.trim();
    if (trimmed) out.push(trimmed);
  }
  return out;
}

export type EscapeParseResult = { ok: true; value: EscapePayload } | { ok: false; error: string };

export function parseEscapePayload(input: unknown): EscapeParseResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Body must be a JSON object" };
  }
  const b = input as Record<string, unknown>;

  const name = str(b.name, MAX_SHORT);
  if (name === null || !name.trim()) return { ok: false, error: "name is required" };

  if (typeof b.state !== "string" || !(STATES as readonly string[]).includes(b.state)) {
    return { ok: false, error: "state must be one of the supported states" };
  }

  const district = str(b.district, MAX_SHORT);
  const locationName = str(b.locationName, MAX_SHORT);
  const durationLabel = str(b.durationLabel, MAX_SHORT);
  const priceLabel = str(b.priceLabel, MAX_SHORT);
  const description = str(b.description, MAX_TEXT);
  const latitude = str(b.latitude, 40);
  const longitude = str(b.longitude, 40);
  if (
    district === null ||
    locationName === null ||
    durationLabel === null ||
    priceLabel === null ||
    description === null ||
    latitude === null ||
    longitude === null
  ) {
    return { ok: false, error: "A text field is not a string or is too long" };
  }

  // The pin is both coordinates or neither.
  const lat = latitude.trim();
  const lng = longitude.trim();
  if (Boolean(lat) !== Boolean(lng)) return { ok: false, error: "Set both latitude and longitude, or neither" };
  if (lat && (!validLatitude(Number(lat)) || !validLongitude(Number(lng)))) {
    return { ok: false, error: "Latitude must be between -90 and 90, longitude between -180 and 180" };
  }

  const activities = strList(b.activities);
  if (!activities) return { ok: false, error: "activities is malformed or too long" };

  if (typeof b.published !== "boolean") return { ok: false, error: "published must be true or false" };

  const cover = imagePair(b.coverImageUrl, b.coverImagePublicId);
  if (!cover) return { ok: false, error: "coverImageUrl must be a Cloudinary URL with its publicId" };
  const coverImageAlt = parseAlt(b.coverImageAlt);
  if (coverImageAlt === null) return { ok: false, error: "Cover image alt text is too long" };

  const gallery = parseGallery(b.gallery);
  if (!gallery.ok) return gallery;

  return {
    ok: true,
    value: {
      name: name.trim(),
      state: b.state,
      district: district.trim(),
      locationName: locationName.trim(),
      latitude: lat,
      longitude: lng,
      activities,
      description: description.trim(),
      durationLabel: durationLabel.trim(),
      priceLabel: priceLabel.trim(),
      coverImageUrl: cover.url,
      coverImagePublicId: cover.publicId,
      coverImageAlt: cover.url ? coverImageAlt : "",
      gallery: gallery.value,
      published: b.published,
    },
  };
}

// Prisma data for a create/update. Optional text the site contract types as
// nullable is stored as null when blank, and `images` (the plain URL list
// the site reads) is rewritten from the gallery.
export function escapeRowData(input: EscapePayload) {
  const orNull = (s: string) => s || null;
  return {
    name: input.name,
    state: input.state,
    district: orNull(input.district),
    locationName: orNull(input.locationName),
    latitude: input.latitude ? Number(input.latitude) : null,
    longitude: input.longitude ? Number(input.longitude) : null,
    activities: input.activities,
    description: input.description,
    durationLabel: orNull(input.durationLabel),
    priceLabel: orNull(input.priceLabel),
    coverImageUrl: input.coverImageUrl,
    coverImagePublicId: input.coverImagePublicId,
    coverImageAlt: input.coverImageAlt,
    gallery: input.gallery,
    images: input.gallery.map((img) => img.url),
    published: input.published,
  };
}

export function toEscapePayload(row: ShortEscape): EscapePayload {
  return {
    name: row.name,
    state: row.state,
    district: row.district ?? "",
    locationName: row.locationName ?? "",
    latitude: row.latitude == null ? "" : String(row.latitude),
    longitude: row.longitude == null ? "" : String(row.longitude),
    activities: row.activities,
    description: row.description,
    durationLabel: row.durationLabel ?? "",
    priceLabel: row.priceLabel ?? "",
    coverImageUrl: row.coverImageUrl,
    coverImagePublicId: row.coverImagePublicId,
    coverImageAlt: row.coverImageAlt,
    gallery: readGallery(row.gallery),
    published: row.published,
  };
}
