import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { journalRowData, parseJournalPayload } from "@/lib/journal-payload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const posts = await prisma.journalPost.findMany({
    orderBy: [{ publishedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
  });
  return NextResponse.json(posts);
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
  const parsed = parseJournalPayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    // Only one post is featured at a time: featuring this one un-features the rest.
    const save = prisma.journalPost.create({ data: journalRowData(parsed.value) });
    const post = parsed.value.featured
      ? (
          await prisma.$transaction([
            prisma.journalPost.updateMany({ where: { featured: true }, data: { featured: false } }),
            save,
          ])
        )[1]
      : await save;
    return NextResponse.json(post, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "Another article already uses this slug" }, { status: 409 });
    }
    throw err;
  }
}
