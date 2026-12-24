import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { journeyDaysData, journeyRowData, parseJourneyPayload } from "@/lib/journey-payload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const journeys = await prisma.journey.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { itinerary: { orderBy: { dayNumber: "asc" } } },
  });
  return NextResponse.json(journeys);
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit("write", clientIp(request));
  if (limited) return limited;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const { response } = await requireApiUser();
  if (response) return response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON" }, { status: 400 });
  }
  const parsed = parseJourneyPayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    // New journeys go to the end of the display order.
    const last = await prisma.journey.aggregate({ _max: { sortOrder: true } });
    const journey = await prisma.journey.create({
      data: {
        ...journeyRowData(parsed.value),
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        itinerary: { create: journeyDaysData(parsed.value) },
      },
      include: { itinerary: { orderBy: { dayNumber: "asc" } } },
    });
    return NextResponse.json(journey, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "Another journey already uses this slug" }, { status: 409 });
    }
    throw err;
  }
}
