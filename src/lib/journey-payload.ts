import type { Journey, JourneyDay } from "@/generated/prisma";
import { DIFFICULTIES, FITNESS_LEVELS, STATES } from "@/lib/experience-options";
import { imagePair, parseAlt, parseGallery, readGallery, type GalleryImage } from "@/lib/images";
import { LEG_MODES, MAX_LEGS_PER_DAY, readLegs, type JourneyLeg, type LegMode } from "@/lib/journey-legs";

// Shape the journey builder form and the /api/journeys endpoints exchange.
// Day numbers aren't sent: a day's position in `itinerary` is its number, so
// reordering in the builder can never leave gaps or duplicates.

export type JourneyDayPayload = {
  title: string;
  drive: string; // the day's overall driving figure, as the PDF gives it
  legs: JourneyLeg[];
  experiences: string[];
  inclusions: string[];
  exclusions: string[];
  imageUrl: string | null;
  imagePublicId: string | null;
  imageAlt: string;
};

export type JourneyPayload = {
  title: string;
  slug: string;
  states: string[];
  route: string;
  nights: number;
  season: string;
  startPoint: string;
  endPoint: string;
  summary: string;
  overview: string;
  difficulty: string;
  priceLabel: string;
  tags: string[];
  notes: string;
  published: boolean;
  featured: boolean;
  // Safety & permits
  maxAltitude: string;
  roadConditions: string;
  activityHours: string;
  fitnessLevel: string;
  notSuitableFor: string[];
  permitsIndian: string;
  permitsForeign: string;
  // Search & sharing
  seoTitle: string;
  seoDescription: string;
  coverImageUrl: string | null;
  coverImagePublicId: string | null;
  coverImageAlt: string;
  gallery: GalleryImage[];
  itinerary: JourneyDayPayload[];
};

export const emptyJourneyDay = (): JourneyDayPayload => ({
  title: "",
  drive: "",
  legs: [],
  experiences: [],
  inclusions: [],
  exclusions: [],
  imageUrl: null,
  imagePublicId: null,
  imageAlt: "",
});

export const emptyJourneyPayload = (): JourneyPayload => ({
  title: "",
  slug: "",
  states: [],
  route: "",
  nights: 0,
  season: "",
  startPoint: "",
  endPoint: "",
  summary: "",
  overview: "",
  difficulty: "",
  priceLabel: "",
  tags: [],
  notes: "",
  published: false,
  featured: false,
  maxAltitude: "",
  roadConditions: "",
  activityHours: "",
  fitnessLevel: "",
  notSuitableFor: [],
  permitsIndian: "",
  permitsForeign: "",
  seoTitle: "",
  seoDescription: "",
  coverImageUrl: null,
  coverImagePublicId: null,
  coverImageAlt: "",
  gallery: [],
  itinerary: [emptyJourneyDay()],
});

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const MAX_TEXT = 20_000;
export const MAX_OVERVIEW = 2_500;
const MAX_SHORT = 500;
const MAX_LIST = 100;
const MAX_DAYS = 60;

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

function parseLegs(value: unknown, label: string): { ok: true; value: JourneyLeg[] } | { ok: false; error: string } {
  if (value == null) return { ok: true, value: [] };
  if (!Array.isArray(value) || value.length > MAX_LEGS_PER_DAY) {
    return { ok: false, error: `${label}: route legs are malformed or there are more than ${MAX_LEGS_PER_DAY}` };
  }
  const legs: JourneyLeg[] = [];
  for (const [i, raw] of value.entries()) {
    const legLabel = `${label}, leg ${i + 1}`;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: `${legLabel} is malformed` };
    const l = raw as Record<string, unknown>;
    const from = str(l.from, MAX_SHORT);
    const to = str(l.to, MAX_SHORT);
    const distance = str(l.distance, MAX_SHORT);
    const duration = str(l.duration, MAX_SHORT);
    const note = str(l.note, MAX_SHORT);
    if (from === null || to === null || distance === null || duration === null || note === null) {
      return { ok: false, error: `${legLabel}: a field is not text or is too long` };
    }
    if (!(LEG_MODES as readonly unknown[]).includes(l.mode)) {
      return { ok: false, error: `${legLabel}: unsupported travel mode` };
    }
    // A leg left completely blank in the builder is just dropped.
    if (!from.trim() && !to.trim() && !distance.trim() && !duration.trim() && !note.trim()) continue;
    if (!from.trim() || !to.trim()) return { ok: false, error: `${legLabel} needs both a from and a to` };
    legs.push({
      from: from.trim(),
      to: to.trim(),
      mode: l.mode as LegMode,
      distance: distance.trim(),
      duration: duration.trim(),
      note: note.trim(),
    });
  }
  return { ok: true, value: legs };
}

function parseDay(input: unknown, index: number): { ok: true; value: JourneyDayPayload } | { ok: false; error: string } {
  const label = `Day ${index + 1}`;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: `${label} is malformed` };
  }
  const d = input as Record<string, unknown>;
  const title = str(d.title, MAX_SHORT);
  if (title === null || !title.trim()) return { ok: false, error: `${label} needs a title` };
  const drive = str(d.drive, MAX_SHORT);
  if (drive === null) return { ok: false, error: `${label}: driving distance is too long` };
  const legs = parseLegs(d.legs, label);
  if (!legs.ok) return legs;
  const experiences = strList(d.experiences, 2_000);
  const inclusions = strList(d.inclusions);
  const exclusions = strList(d.exclusions);
  if (!experiences || !inclusions || !exclusions) {
    return { ok: false, error: `${label}: a list is malformed or too long` };
  }
  const image = imagePair(d.imageUrl, d.imagePublicId);
  if (!image) return { ok: false, error: `${label}: image must be a Cloudinary URL with its publicId` };
  const imageAlt = parseAlt(d.imageAlt);
  if (imageAlt === null) return { ok: false, error: `${label}: image alt text is too long` };
  return {
    ok: true,
    value: {
      title: title.trim(),
      drive: drive.trim(),
      legs: legs.value,
      experiences,
      inclusions,
      exclusions,
      imageUrl: image.url,
      imagePublicId: image.publicId,
      imageAlt: image.url ? imageAlt : "",
    },
  };
}

export type JourneyParseResult = { ok: true; value: JourneyPayload } | { ok: false; error: string };

export function parseJourneyPayload(input: unknown): JourneyParseResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Body must be a JSON object" };
  }
  const b = input as Record<string, unknown>;

  const title = str(b.title, MAX_SHORT);
  if (title === null || !title.trim()) return { ok: false, error: "title is required" };

  const rawSlug = str(b.slug, 120);
  if (rawSlug === null) return { ok: false, error: "slug is too long" };
  const slug = slugify(rawSlug || title);
  if (!slug) return { ok: false, error: "slug must contain letters or numbers" };

  const states = strList(b.states);
  if (!states || !states.every((s) => (STATES as readonly string[]).includes(s))) {
    return { ok: false, error: "states contains an unsupported value" };
  }

  const difficulty = str(b.difficulty, MAX_SHORT);
  if (difficulty === null || (difficulty && !(DIFFICULTIES as readonly string[]).includes(difficulty))) {
    return { ok: false, error: "difficulty must be one of the supported difficulties" };
  }

  const nights = b.nights;
  if (typeof nights !== "number" || !Number.isInteger(nights) || nights < 0 || nights > MAX_DAYS) {
    return { ok: false, error: "nights must be a whole number" };
  }

  const route = str(b.route, MAX_SHORT);
  const season = str(b.season, MAX_SHORT);
  const startPoint = str(b.startPoint, MAX_SHORT);
  const endPoint = str(b.endPoint, MAX_SHORT);
  const priceLabel = str(b.priceLabel, MAX_SHORT);
  const summary = str(b.summary, MAX_TEXT);
  const overview = str(b.overview, MAX_OVERVIEW);
  if (overview === null) return { ok: false, error: `overview must be ${MAX_OVERVIEW} characters or fewer` };
  const notes = str(b.notes, MAX_TEXT);
  const maxAltitude = str(b.maxAltitude, MAX_SHORT);
  const activityHours = str(b.activityHours, MAX_SHORT);
  const roadConditions = str(b.roadConditions, MAX_TEXT);
  const permitsIndian = str(b.permitsIndian, MAX_TEXT);
  const permitsForeign = str(b.permitsForeign, MAX_TEXT);
  const seoTitle = str(b.seoTitle, MAX_SHORT);
  const seoDescription = str(b.seoDescription, MAX_SHORT);
  if (
    maxAltitude === null ||
    activityHours === null ||
    roadConditions === null ||
    permitsIndian === null ||
    permitsForeign === null ||
    seoTitle === null ||
    seoDescription === null ||
    route === null ||
    season === null ||
    startPoint === null ||
    endPoint === null ||
    priceLabel === null ||
    summary === null ||
    notes === null
  ) {
    return { ok: false, error: "A text field is not a string or is too long" };
  }

  const fitnessLevel = str(b.fitnessLevel, MAX_SHORT);
  if (fitnessLevel === null || (fitnessLevel && !(FITNESS_LEVELS as readonly string[]).includes(fitnessLevel))) {
    return { ok: false, error: "fitnessLevel must be one of the supported fitness levels" };
  }

  const tags = strList(b.tags);
  if (!tags) return { ok: false, error: "tags is malformed or too long" };
  const notSuitableFor = strList(b.notSuitableFor);
  if (!notSuitableFor) return { ok: false, error: "notSuitableFor is malformed or too long" };

  if (typeof b.published !== "boolean") return { ok: false, error: "published must be true or false" };
  if (typeof b.featured !== "boolean") return { ok: false, error: "featured must be true or false" };

  const cover = imagePair(b.coverImageUrl, b.coverImagePublicId);
  if (!cover) return { ok: false, error: "coverImageUrl must be a Cloudinary URL with its publicId" };
  const coverImageAlt = parseAlt(b.coverImageAlt);
  if (coverImageAlt === null) return { ok: false, error: "Cover image alt text is too long" };

  const gallery = parseGallery(b.gallery);
  if (!gallery.ok) return gallery;

  if (!Array.isArray(b.itinerary) || b.itinerary.length === 0) {
    return { ok: false, error: "A journey needs at least one day" };
  }
  if (b.itinerary.length > MAX_DAYS) return { ok: false, error: `A journey can have at most ${MAX_DAYS} days` };
  const itinerary: JourneyDayPayload[] = [];
  for (const [i, day] of b.itinerary.entries()) {
    const parsed = parseDay(day, i);
    if (!parsed.ok) return parsed;
    itinerary.push(parsed.value);
  }

  return {
    ok: true,
    value: {
      title: title.trim(),
      slug,
      states,
      route: route.trim(),
      nights,
      season: season.trim(),
      startPoint: startPoint.trim(),
      endPoint: endPoint.trim(),
      summary,
      overview: overview.trim(),
      difficulty,
      priceLabel: priceLabel.trim(),
      tags,
      notes,
      published: b.published,
      featured: b.featured,
      maxAltitude: maxAltitude.trim(),
      roadConditions: roadConditions.trim(),
      activityHours: activityHours.trim(),
      fitnessLevel,
      notSuitableFor,
      permitsIndian: permitsIndian.trim(),
      permitsForeign: permitsForeign.trim(),
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      coverImageUrl: cover.url,
      coverImagePublicId: cover.publicId,
      coverImageAlt: cover.url ? coverImageAlt : "",
      gallery: gallery.value,
      itinerary,
    },
  };
}

// Prisma data for the journey row itself (days are written separately).
export function journeyRowData(input: JourneyPayload) {
  const { itinerary, ...rest } = input;
  return { ...rest, days: itinerary.length };
}

export function journeyDaysData(input: JourneyPayload) {
  return input.itinerary.map((day, i) => ({ ...day, dayNumber: i + 1 }));
}

export function toJourneyPayload(journey: Journey & { itinerary: JourneyDay[] }): JourneyPayload {
  return {
    title: journey.title,
    slug: journey.slug,
    states: journey.states,
    route: journey.route,
    nights: journey.nights,
    season: journey.season,
    startPoint: journey.startPoint,
    endPoint: journey.endPoint,
    summary: journey.summary,
    overview: journey.overview,
    difficulty: journey.difficulty,
    priceLabel: journey.priceLabel,
    tags: journey.tags,
    notes: journey.notes,
    published: journey.published,
    featured: journey.featured,
    maxAltitude: journey.maxAltitude,
    roadConditions: journey.roadConditions,
    activityHours: journey.activityHours,
    fitnessLevel: journey.fitnessLevel,
    notSuitableFor: journey.notSuitableFor,
    permitsIndian: journey.permitsIndian,
    permitsForeign: journey.permitsForeign,
    seoTitle: journey.seoTitle,
    seoDescription: journey.seoDescription,
    coverImageUrl: journey.coverImageUrl,
    coverImagePublicId: journey.coverImagePublicId,
    coverImageAlt: journey.coverImageAlt,
    gallery: readGallery(journey.gallery),
    itinerary: [...journey.itinerary]
      .sort((a, b) => a.dayNumber - b.dayNumber)
      .map((d) => ({
        title: d.title,
        drive: d.drive,
        legs: readLegs(d.legs),
        experiences: d.experiences,
        inclusions: d.inclusions,
        exclusions: d.exclusions,
        imageUrl: d.imageUrl,
        imagePublicId: d.imagePublicId,
        imageAlt: d.imageAlt,
      })),
  };
}
