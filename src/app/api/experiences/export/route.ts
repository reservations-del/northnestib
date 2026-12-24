import { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { buildWhere, matchesSearch, parseFilters } from "@/lib/experience-filters";
import type { ContactEntry } from "@/lib/experience-options";
import { csvResponse } from "@/lib/csv";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

// CSV download of the experiences the dashboard is showing: takes the same
// query string as /dashboard, so active filters and search carry over.

// Stored contacts as one cell: "Name (phone) – note; …".
function contacts(value: unknown): string {
  if (!Array.isArray(value)) return "";
  return (value as Partial<ContactEntry>[])
    .map((c) => {
      const name = [c?.name, c?.phone && `(${c.phone})`].filter(Boolean).join(" ");
      return [name, c?.note].filter(Boolean).join(" – ");
    })
    .filter(Boolean)
    .join("; ");
}

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const rows = await prisma.experience.findMany({
    where: buildWhere(filters),
    orderBy: { createdAt: "desc" },
  });
  const experiences = rows.filter((row) => matchesSearch(filters.q, row));

  const header = [
    "Name",
    "Slug",
    "State",
    "District",
    "Description",
    "Experience type",
    "Duration",
    "Difficulty",
    "Age group",
    "Ideal season",
    "Challenges",
    "Challenges note",
    "Transport",
    "Stay",
    "Food",
    "Ideal for",
    "Sales pointers",
    "Operation pointers",
    "Nearby experiences",
    "Notes",
    "Tags",
    "Hotel contacts",
    "Homestay contacts",
    "Cab contacts",
    "Cover image URL",
    "Cover image alt",
  ];

  const lines = experiences.map((e) => [
    e.name,
    e.slug,
    e.state,
    e.district,
    e.description,
    e.experienceType.join("; "),
    e.duration,
    e.difficulty,
    e.ageGroup.join("; "),
    e.idealSeason.join("; "),
    e.challenges.join("; "),
    e.challengesNote,
    e.transportOption.join("; "),
    e.stayOption.join("; "),
    e.foodOption.join("; "),
    e.idealFor.join("; "),
    e.salesPointers,
    e.operationPointers,
    e.nearbyExperiences,
    e.notes,
    e.tags.join("; "),
    contacts(e.hotelContacts),
    contacts(e.homestayContacts),
    contacts(e.cabContacts),
    e.coverImageUrl,
    e.coverImageAlt,
  ]);

  return csvResponse("experiences", header, lines);
}
