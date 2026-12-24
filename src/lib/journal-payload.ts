import type { JournalPost } from "@/generated/prisma";
import { imagePair, parseAlt } from "@/lib/images";
import { JOURNAL_CATEGORY_VALUES, estimateReadMinutes } from "@/lib/journal-options";
import { slugify } from "@/lib/journey-payload";

// Shape the journal form and the /api/journal endpoints exchange.
// `publishedAt` travels as a YYYY-MM-DD date string ("" = not set yet).

export type JournalPayload = {
  title: string;
  slug: string;
  category: string;
  label: string;
  excerpt: string;
  body: string;
  author: string;
  readMinutes: number; // 0 = work it out from the body
  publishedAt: string;
  published: boolean;
  featured: boolean;
  tags: string[];
  notes: string;
  coverImageUrl: string | null;
  coverImagePublicId: string | null;
  coverImageAlt: string;
};

export const emptyJournalPayload = (): JournalPayload => ({
  title: "",
  slug: "",
  category: "",
  label: "",
  excerpt: "",
  body: "",
  author: "Northnest",
  readMinutes: 0,
  publishedAt: "",
  published: false,
  featured: false,
  tags: [],
  notes: "",
  coverImageUrl: null,
  coverImagePublicId: null,
  coverImageAlt: "",
});

const MAX_BODY = 200_000; // a long-form article in Markdown
const MAX_TEXT = 20_000;
const MAX_SHORT = 500;
const MAX_LIST = 100;
const MAX_READ_MINUTES = 240;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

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

export type JournalParseResult = { ok: true; value: JournalPayload } | { ok: false; error: string };

export function parseJournalPayload(input: unknown): JournalParseResult {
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

  if (typeof b.category !== "string" || !JOURNAL_CATEGORY_VALUES.includes(b.category)) {
    return { ok: false, error: "category must be one of the journal categories" };
  }

  const label = str(b.label, MAX_SHORT);
  const excerpt = str(b.excerpt, MAX_TEXT);
  const body = str(b.body, MAX_BODY);
  const author = str(b.author, MAX_SHORT);
  const notes = str(b.notes, MAX_TEXT);
  const publishedAt = str(b.publishedAt, 10);
  if (
    label === null ||
    excerpt === null ||
    body === null ||
    author === null ||
    notes === null ||
    publishedAt === null
  ) {
    return { ok: false, error: "A text field is not a string or is too long" };
  }
  if (publishedAt && (!DATE_ONLY.test(publishedAt) || Number.isNaN(Date.parse(publishedAt)))) {
    return { ok: false, error: "publishedAt must be a YYYY-MM-DD date" };
  }

  const readMinutes = b.readMinutes ?? 0;
  if (
    typeof readMinutes !== "number" ||
    !Number.isInteger(readMinutes) ||
    readMinutes < 0 ||
    readMinutes > MAX_READ_MINUTES
  ) {
    return { ok: false, error: "readMinutes must be a whole number of minutes" };
  }

  const tags = strList(b.tags);
  if (!tags) return { ok: false, error: "tags is malformed or too long" };

  if (typeof b.published !== "boolean") return { ok: false, error: "published must be true or false" };
  if (typeof b.featured !== "boolean") return { ok: false, error: "featured must be true or false" };

  const cover = imagePair(b.coverImageUrl, b.coverImagePublicId);
  if (!cover) return { ok: false, error: "coverImageUrl must be a Cloudinary URL with its publicId" };
  const coverImageAlt = parseAlt(b.coverImageAlt);
  if (coverImageAlt === null) return { ok: false, error: "Cover image alt text is too long" };

  return {
    ok: true,
    value: {
      title: title.trim(),
      slug,
      category: b.category,
      label: label.trim(),
      excerpt: excerpt.trim(),
      body,
      author: author.trim() || "Northnest",
      readMinutes,
      publishedAt,
      published: b.published,
      featured: b.featured,
      tags,
      notes,
      coverImageUrl: cover.url,
      coverImagePublicId: cover.publicId,
      coverImageAlt: cover.url ? coverImageAlt : "",
    },
  };
}

// Prisma data for a create/update. A post published without a date gets
// today's (so the public byline is never blank); read time falls back to
// an estimate from the body.
export function journalRowData(input: JournalPayload) {
  const { publishedAt, readMinutes, ...rest } = input;
  const date = publishedAt ? new Date(`${publishedAt}T00:00:00.000Z`) : input.published ? new Date() : null;
  return {
    ...rest,
    publishedAt: date,
    readMinutes: readMinutes || estimateReadMinutes(input.body),
  };
}

export function toJournalPayload(post: JournalPost): JournalPayload {
  return {
    title: post.title,
    slug: post.slug,
    category: post.category,
    label: post.label,
    excerpt: post.excerpt,
    body: post.body,
    author: post.author,
    // A stored read time equal to the estimate was auto-filled, so it goes
    // back to "auto" and keeps tracking the body as it's edited.
    readMinutes: post.readMinutes === estimateReadMinutes(post.body) ? 0 : post.readMinutes,
    publishedAt: post.publishedAt ? post.publishedAt.toISOString().slice(0, 10) : "",
    published: post.published,
    featured: post.featured,
    tags: post.tags,
    notes: post.notes,
    coverImageUrl: post.coverImageUrl,
    coverImagePublicId: post.coverImagePublicId,
    coverImageAlt: post.coverImageAlt,
  };
}
