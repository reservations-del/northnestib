import { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { journalCategoryLabel } from "@/lib/journal-options";
import { csvResponse, numberedCells, numberedHeaders } from "@/lib/csv";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

// CSV download of every Journal article: cover image link, plus any images
// embedded in the Markdown body (![alt](url)), one per column.

const bodyImages = (body: string) => Array.from(body.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/g), (m) => m[1]);

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const rows = await prisma.journalPost.findMany({
    orderBy: [{ publishedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
  });

  const posts = rows.map((row) => ({ ...row, bodyImages: bodyImages(row.body) }));
  const maxImages = Math.max(0, ...posts.map((p) => p.bodyImages.length));

  const header = [
    "Title",
    "Slug",
    "Category",
    "Excerpt",
    "Body (Markdown)",
    "Author",
    "Read minutes",
    "Byline date",
    "Published",
    "Featured",
    "Tags",
    "Notes",
    "Cover image URL",
    "Cover image alt",
    ...numberedHeaders(maxImages, (n) => `Body image ${n} URL`),
  ];

  const lines = posts.map((p) => [
    p.title,
    p.slug,
    p.label || journalCategoryLabel(p.category),
    p.excerpt,
    p.body,
    p.author,
    p.readMinutes,
    p.publishedAt?.toISOString().slice(0, 10) ?? null,
    p.published ? "Yes" : "No",
    p.featured ? "Yes" : "No",
    p.tags.join("; "),
    p.notes,
    p.coverImageUrl,
    p.coverImageAlt,
    ...numberedCells(maxImages, p.bodyImages),
  ]);

  return csvResponse("journal", header, lines);
}
