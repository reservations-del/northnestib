import { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { readGallery } from "@/lib/images";
import { csvResponse, numberedCells, numberedHeaders } from "@/lib/csv";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

// CSV download of every Short Escape, with its cover and gallery image links
// (one gallery image per column, so they stay clickable in a spreadsheet).

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const rows = await prisma.shortEscape.findMany({ orderBy: [{ state: "asc" }, { name: "asc" }] });

  const escapes = rows.map((row) => ({ ...row, gallery: readGallery(row.gallery) }));
  const maxImages = Math.max(0, ...escapes.map((e) => e.gallery.length));

  const header = [
    "Name",
    "State",
    "District",
    "Location",
    "Latitude",
    "Longitude",
    "Map link",
    "Activities",
    "Duration",
    "Price",
    "Description",
    "Published",
    "Cover image URL",
    "Cover image alt",
    "Gallery image count",
    ...numberedHeaders(maxImages, (n) => `Image ${n} URL`),
  ];

  const lines = escapes.map((e) => {
    const hasPin = e.latitude != null && e.longitude != null;
    return [
      e.name,
      e.state,
      e.district,
      e.locationName,
      e.latitude,
      e.longitude,
      hasPin ? `https://www.google.com/maps?q=${e.latitude},${e.longitude}` : null,
      e.activities.join("; "),
      e.durationLabel,
      e.priceLabel,
      e.description,
      e.published ? "Yes" : "No",
      e.coverImageUrl,
      e.coverImageAlt,
      e.gallery.length,
      ...numberedCells(maxImages, e.gallery.map((g) => g.url)),
    ];
  });

  return csvResponse("short-escapes", header, lines);
}
