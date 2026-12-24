import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, rejectCrossOrigin } from "@/lib/auth/require-user";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";
import { SiteImagesError } from "@/lib/site-images";
import { saveTextChanges } from "@/lib/site-text";
import { TEXT_KEY, type TextChange } from "@/lib/site-text-fields";

// PUT JSON { changes: [{ key, value } | { key, reset: true }] }
//
// Saves the website's copy in one all-or-nothing call to the website's bulk
// endpoint (uness/dashboard/TEXT_ARCHITECTURE.md §8.5), stamped with the
// signed-in admin. A rejected save returns 400 { error, errors: { key: msg } }.

const MAX_CHANGES = 500;

function parseChanges(body: unknown): TextChange[] | null {
  const changes = (body as { changes?: unknown } | null)?.changes;
  if (!Array.isArray(changes) || changes.length === 0 || changes.length > MAX_CHANGES) return null;
  const seen = new Set<string>();
  const out: TextChange[] = [];
  for (const c of changes as Record<string, unknown>[]) {
    const key = c?.key;
    if (typeof key !== "string" || !TEXT_KEY.test(key) || seen.has(key)) return null;
    seen.add(key);
    if (c.reset === true) out.push({ key, reset: true });
    else if (typeof c.value === "string") out.push({ key, value: c.value });
    else return null;
  }
  return out;
}

export async function PUT(request: NextRequest) {
  const limited = await enforceRateLimit("write", clientIp(request));
  if (limited) return limited;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const { user, response } = await requireApiUser();
  if (response) return response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON" }, { status: 400 });
  }
  const changes = parseChanges(body);
  if (!changes) {
    return NextResponse.json(
      { error: `Send 1–${MAX_CHANGES} changes, each { key, value } or { key, reset: true }, a key at most once.` },
      { status: 400 },
    );
  }

  try {
    const fields = await saveTextChanges(changes, user.email ?? user.name ?? null);
    return NextResponse.json({ fields });
  } catch (err) {
    if (!(err instanceof SiteImagesError)) throw err;
    return NextResponse.json({ error: err.message, errors: err.errors ?? {} }, { status: err.status });
  }
}
