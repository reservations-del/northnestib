import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { journeyDaysData, journeyRowData, parseJourneyPayload } from "@/lib/journey-payload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const journey = await prisma.journey.findUnique({
    where: { id },
    include: { itinerary: { orderBy: { dayNumber: "asc" } } },
  });
  if (!journey) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(journey);
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const limited = await enforceRateLimit("write", clientIp(request));
  if (limited) return limited;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const { response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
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

  const existing = await prisma.journey.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // The builder always sends the whole itinerary, so the day rows are
  // replaced wholesale — simpler than diffing, and reorders come for free.
  try {
    const [, , journey] = await prisma.$transaction([
      prisma.journeyDay.deleteMany({ where: { journeyId: id } }),
      prisma.journeyDay.createMany({
        data: journeyDaysData(parsed.value).map((day) => ({ ...day, journeyId: id })),
      }),
      prisma.journey.update({
        where: { id },
        data: journeyRowData(parsed.value),
        include: { itinerary: { orderBy: { dayNumber: "asc" } } },
      }),
    ]);
    return NextResponse.json(journey);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "Another journey already uses this slug" }, { status: 409 });
    }
    throw err;
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const limited = await enforceRateLimit("write", clientIp(request));
  if (limited) return limited;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const { response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const existing = await prisma.journey.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Days go with it (onDelete: Cascade).
  await prisma.journey.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
