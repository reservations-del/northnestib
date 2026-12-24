import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { parseExperiencePayload, sanitizeExperiencePayload } from "@/lib/experience-payload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const experiences = await prisma.experience.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(experiences);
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
  const parsed = parseExperiencePayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const experience = await prisma.experience.create({
      data: sanitizeExperiencePayload(parsed.value),
    });
    return NextResponse.json(experience, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "Another experience already uses this slug" }, { status: 409 });
    }
    throw err;
  }
}
