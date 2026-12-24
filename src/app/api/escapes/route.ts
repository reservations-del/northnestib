import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { escapeRowData, parseEscapePayload } from "@/lib/escape-payload";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit("read", clientIp(request));
  if (limited) return limited;

  const { response } = await requireApiUser();
  if (response) return response;

  const escapes = await prisma.shortEscape.findMany({ orderBy: [{ state: "asc" }, { name: "asc" }] });
  return NextResponse.json(escapes);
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
  const parsed = parseEscapePayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const escape = await prisma.shortEscape.create({ data: escapeRowData(parsed.value) });
  return NextResponse.json(escape, { status: 201 });
}
