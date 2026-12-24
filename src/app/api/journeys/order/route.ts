import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

// Saves the journeys' display order. The body is every journey id, in the
// new order; anything else (missing, extra or repeated ids) is refused, so
// a stale list can't silently drop a journey out of the ordering.
export async function PUT(request: NextRequest) {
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
  const ids = (body as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(ids) || ids.length > 1000 || !ids.every((id) => typeof id === "string")) {
    return NextResponse.json({ error: "ids must be a list of journey ids" }, { status: 400 });
  }

  const existing = await prisma.journey.findMany({ select: { id: true } });
  const known = new Set(existing.map((j) => j.id));
  if (new Set(ids).size !== ids.length || ids.length !== known.size || !ids.every((id) => known.has(id))) {
    return NextResponse.json(
      { error: "The journey list has changed since the page loaded. Reload and try again." },
      { status: 409 },
    );
  }

  await prisma.$transaction(
    ids.map((id, i) => prisma.journey.update({ where: { id }, data: { sortOrder: i + 1 } })),
  );
  return NextResponse.json({ ok: true });
}
