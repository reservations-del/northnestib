import type { Experience } from "@/generated/prisma";
import {
  AGE_GROUPS,
  type ContactEntry,
  DIFFICULTIES,
  DURATIONS,
  dropBlankContacts,
  FOOD_OPTIONS,
  STATES,
  TRANSPORT_OPTIONS,
} from "@/lib/experience-options";
import { imagePair, parseAlt } from "@/lib/images";
import { slugify } from "@/lib/journey-payload";

function toContacts(value: unknown): ContactEntry[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => {
    const record = (entry ?? {}) as Record<string, unknown>;
    return {
      name: typeof record.name === "string" ? record.name : "",
      phone: typeof record.phone === "string" ? record.phone : "",
      note: typeof record.note === "string" ? record.note : "",
    };
  });
}

export type ExperiencePayload = {
  name: string;
  slug: string;
  state: string;
  district: string;
  description: string;
  experienceType: string[];
  duration: string;
  difficulty: string;
  ageGroup: string[];
  idealSeason: string[];
  challenges: string[];
  challengesNote: string;
  transportOption: string[];
  stayOption: string[];
  foodOption: string[];
  idealFor: string[];
  salesPointers: string;
  operationPointers: string;
  nearbyExperiences: string;
  notes: string;
  tags: string[];
  hotelContacts: ContactEntry[];
  homestayContacts: ContactEntry[];
  cabContacts: ContactEntry[];
  coverImageUrl: string | null;
  coverImagePublicId: string | null;
  coverImageAlt: string;
};

export const emptyExperiencePayload = (): ExperiencePayload => ({
  name: "",
  slug: "",
  state: "",
  district: "",
  description: "",
  experienceType: [],
  duration: "",
  difficulty: "",
  ageGroup: [],
  idealSeason: [],
  challenges: [],
  challengesNote: "",
  transportOption: [],
  stayOption: [],
  foodOption: [],
  idealFor: [],
  salesPointers: "",
  operationPointers: "",
  nearbyExperiences: "",
  notes: "",
  tags: [],
  hotelContacts: [],
  homestayContacts: [],
  cabContacts: [],
  coverImageUrl: null,
  coverImagePublicId: null,
  coverImageAlt: "",
});

// Server-side validation of an incoming create/update body. The client
// form only offers values from the fixed lists in experience-options.ts,
// but the API must not trust that: every field is type-checked here, the
// fixed-list fields are checked against their lists, and free-text fields
// are length-capped. Returns a fully-typed payload or a user-facing error.

const MAX_TEXT = 20_000; // long-form notes
const MAX_SHORT = 500; // name, district, tags, contact fields
const MAX_LIST = 100; // items per array field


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

function oneOf(value: unknown, allowed: readonly string[]): string | null {
  return typeof value === "string" && allowed.includes(value) ? value : null;
}

function subsetOf(value: unknown, allowed: readonly string[]): string[] | null {
  const list = strList(value);
  if (!list) return null;
  return list.every((item) => allowed.includes(item)) ? list : null;
}

function contactList(value: unknown): ContactEntry[] | null {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_LIST) return null;
  const out: ContactEntry[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const record = entry as Record<string, unknown>;
    const name = str(record.name, MAX_SHORT);
    const phone = str(record.phone, MAX_SHORT);
    const note = str(record.note, MAX_SHORT);
    if (name === null || phone === null || note === null) return null;
    out.push({ name, phone, note });
  }
  return out;
}

export type ParseResult = { ok: true; value: ExperiencePayload } | { ok: false; error: string };

export function parseExperiencePayload(input: unknown): ParseResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Body must be a JSON object" };
  }
  const b = input as Record<string, unknown>;

  const name = str(b.name, MAX_SHORT);
  if (name === null || !name.trim()) return { ok: false, error: "name is required" };

  // Public URL (/journeys/{slug}). Blank follows the name.
  const rawSlug = str(b.slug, 120);
  if (rawSlug === null) return { ok: false, error: "slug is too long" };
  const slug = slugify(rawSlug || name);
  if (!slug) return { ok: false, error: "slug must contain letters or numbers" };

  const state = oneOf(b.state, STATES);
  if (!state) return { ok: false, error: "state must be one of the supported states" };
  const duration = oneOf(b.duration, DURATIONS);
  if (!duration) return { ok: false, error: "duration must be one of the supported durations" };
  const difficulty = oneOf(b.difficulty, DIFFICULTIES);
  if (!difficulty) {
    return { ok: false, error: "difficulty must be one of the supported difficulties" };
  }

  const ageGroup = subsetOf(b.ageGroup, AGE_GROUPS);
  if (!ageGroup) return { ok: false, error: "ageGroup contains an unsupported value" };
  const transportOption = subsetOf(b.transportOption, TRANSPORT_OPTIONS);
  if (!transportOption) return { ok: false, error: "transportOption contains an unsupported value" };
  const foodOption = subsetOf(b.foodOption, FOOD_OPTIONS);
  if (!foodOption) return { ok: false, error: "foodOption contains an unsupported value" };

  const district = str(b.district, MAX_SHORT);
  const description = str(b.description, MAX_TEXT);
  const challengesNote = str(b.challengesNote, MAX_TEXT);
  const salesPointers = str(b.salesPointers, MAX_TEXT);
  const operationPointers = str(b.operationPointers, MAX_TEXT);
  const nearbyExperiences = str(b.nearbyExperiences, MAX_TEXT);
  const notes = str(b.notes, MAX_TEXT);
  if (
    district === null ||
    description === null ||
    challengesNote === null ||
    salesPointers === null ||
    operationPointers === null ||
    nearbyExperiences === null ||
    notes === null
  ) {
    return { ok: false, error: "A text field is not a string or is too long" };
  }

  const experienceType = strList(b.experienceType);
  const idealSeason = strList(b.idealSeason);
  const challenges = strList(b.challenges);
  const stayOption = strList(b.stayOption);
  const idealFor = strList(b.idealFor);
  const tags = strList(b.tags);
  if (!experienceType || !idealSeason || !challenges || !stayOption || !idealFor || !tags) {
    return { ok: false, error: "A list field is malformed or too long" };
  }

  const hotelContacts = contactList(b.hotelContacts);
  const homestayContacts = contactList(b.homestayContacts);
  const cabContacts = contactList(b.cabContacts);
  if (!hotelContacts || !homestayContacts || !cabContacts) {
    return { ok: false, error: "A contact list is malformed" };
  }

  const cover = imagePair(b.coverImageUrl, b.coverImagePublicId);
  if (!cover) return { ok: false, error: "coverImageUrl must be a Cloudinary URL with its publicId" };
  const coverImageAlt = parseAlt(b.coverImageAlt);
  if (coverImageAlt === null) return { ok: false, error: "Cover image alt text is too long" };

  return {
    ok: true,
    value: {
      name,
      slug,
      state,
      district,
      description,
      experienceType,
      duration,
      difficulty,
      ageGroup,
      idealSeason,
      challenges,
      challengesNote,
      transportOption,
      stayOption,
      foodOption,
      idealFor,
      salesPointers,
      operationPointers,
      nearbyExperiences,
      notes,
      tags,
      hotelContacts,
      homestayContacts,
      cabContacts,
      coverImageUrl: cover.url,
      coverImagePublicId: cover.publicId,
      coverImageAlt: cover.url ? coverImageAlt : "",
    },
  };
}

// Mirrors the legacy tool's save-time sanitizer: trim name/district (empty
// district becomes null), drop contact rows that are entirely blank.
export function sanitizeExperiencePayload(input: ExperiencePayload) {
  return {
    name: input.name.trim(),
    slug: input.slug,
    state: input.state,
    district: input.district.trim() || null,
    description: input.description.trim(),
    experienceType: input.experienceType,
    duration: input.duration,
    difficulty: input.difficulty,
    ageGroup: input.ageGroup,
    idealSeason: input.idealSeason,
    challenges: input.challenges,
    challengesNote: input.challengesNote,
    transportOption: input.transportOption,
    stayOption: input.stayOption,
    foodOption: input.foodOption,
    idealFor: input.idealFor,
    salesPointers: input.salesPointers,
    operationPointers: input.operationPointers,
    nearbyExperiences: input.nearbyExperiences,
    notes: input.notes,
    tags: input.tags,
    hotelContacts: dropBlankContacts(input.hotelContacts),
    homestayContacts: dropBlankContacts(input.homestayContacts),
    cabContacts: dropBlankContacts(input.cabContacts),
    coverImageUrl: input.coverImageUrl,
    coverImagePublicId: input.coverImagePublicId,
    coverImageAlt: input.coverImageAlt,
  };
}

// Maps a Prisma Experience row back into the form/API payload shape.
export function toExperiencePayload(experience: Experience): ExperiencePayload {
  return {
    name: experience.name,
    slug: experience.slug,
    state: experience.state,
    district: experience.district ?? "",
    description: experience.description,
    experienceType: experience.experienceType,
    duration: experience.duration,
    difficulty: experience.difficulty,
    ageGroup: experience.ageGroup,
    idealSeason: experience.idealSeason,
    challenges: experience.challenges,
    challengesNote: experience.challengesNote,
    transportOption: experience.transportOption,
    stayOption: experience.stayOption,
    foodOption: experience.foodOption,
    idealFor: experience.idealFor,
    salesPointers: experience.salesPointers,
    operationPointers: experience.operationPointers,
    nearbyExperiences: experience.nearbyExperiences,
    notes: experience.notes,
    tags: experience.tags,
    hotelContacts: toContacts(experience.hotelContacts),
    homestayContacts: toContacts(experience.homestayContacts),
    cabContacts: toContacts(experience.cabContacts),
    coverImageUrl: experience.coverImageUrl,
    coverImagePublicId: experience.coverImagePublicId,
    coverImageAlt: experience.coverImageAlt,
  };
}
