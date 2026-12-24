import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { journalRowData, parseJournalPayload } from "@/lib/journal-payload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const post = await prisma.journalPost.findUnique({ where: { id } });
  if (!post) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(post);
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
  const parsed = parseJournalPayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const existing = await prisma.journalPost.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    // Only one post is featured at a time: featuring this one un-features the rest.
    const save = prisma.journalPost.update({ where: { id }, data: journalRowData(parsed.value) });
    const post = parsed.value.featured
      ? (
          await prisma.$transaction([
            prisma.journalPost.updateMany({
              where: { featured: true, id: { not: id } },
              data: { featured: false },
            }),
            save,
          ])
        )[1]
      : await save;
    return NextResponse.json(post);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "Another article already uses this slug" }, { status: 409 });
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
  const existing = await prisma.journalPost.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.journalPost.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
