import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { escapeRowData, parseEscapePayload } from "@/lib/escape-payload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const escape = await prisma.shortEscape.findUnique({ where: { id } });
  if (!escape) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(escape);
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
  const parsed = parseEscapePayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const existing = await prisma.shortEscape.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const escape = await prisma.shortEscape.update({ where: { id }, data: escapeRowData(parsed.value) });
  return NextResponse.json(escape);
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const limited = await enforceRateLimit("write", clientIp(request));
  if (limited) return limited;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const { response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const existing = await prisma.shortEscape.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.shortEscape.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
