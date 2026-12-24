import { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { readGallery } from "@/lib/images";
import { csvResponse, numberedCells, numberedHeaders } from "@/lib/csv";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

// CSV download of every Journey, one row each, in display order: cover,
// gallery and per-day image links get a column apiece so they stay clickable.

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const rows = await prisma.journey.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { itinerary: { orderBy: { dayNumber: "asc" } } },
  });

  const journeys = rows.map((row) => ({ ...row, gallery: readGallery(row.gallery) }));
  const maxImages = Math.max(0, ...journeys.map((j) => j.gallery.length));
  const maxDays = Math.max(0, ...journeys.map((j) => j.itinerary.length));

  const header = [
    "Title",
    "Slug",
    "States",
    "Route",
    "Days",
    "Nights",
    "Season",
    "Start point",
    "End point",
    "Summary",
    "Overview",
    "Difficulty",
    "Price",
    "Tags",
    "Max altitude",
    "Road conditions",
    "Activity hours",
    "Fitness level",
    "Not suitable for",
    "Permits (Indian)",
    "Permits (foreign)",
    "SEO title",
    "SEO description",
    "Notes",
    "Published",
    "Featured",
    "Itinerary",
    "Cover image URL",
    "Cover image alt",
    "Gallery image count",
    ...numberedHeaders(maxImages, (n) => `Image ${n} URL`),
    ...numberedHeaders(maxDays, (n) => `Day ${n} image URL`),
  ];

  const lines = journeys.map((j) => [
    j.title,
    j.slug,
    j.states.join("; "),
    j.route,
    j.days,
    j.nights,
    j.season,
    j.startPoint,
    j.endPoint,
    j.summary,
    j.overview,
    j.difficulty,
    j.priceLabel,
    j.tags.join("; "),
    j.maxAltitude,
    j.roadConditions,
    j.activityHours,
    j.fitnessLevel,
    j.notSuitableFor.join("; "),
    j.permitsIndian,
    j.permitsForeign,
    j.seoTitle,
    j.seoDescription,
    j.notes,
    j.published ? "Yes" : "No",
    j.featured ? "Yes" : "No",
    j.itinerary.map((d) => `Day ${d.dayNumber}: ${d.title}`).join("\n"),
    j.coverImageUrl,
    j.coverImageAlt,
    j.gallery.length,
    ...numberedCells(maxImages, j.gallery.map((g) => g.url)),
    ...numberedCells(maxDays, j.itinerary.map((d) => d.imageUrl)),
  ]);

  return csvResponse("journeys", header, lines);
}
