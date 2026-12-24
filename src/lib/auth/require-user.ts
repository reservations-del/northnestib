import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { isAllowedEmail } from "@/lib/allowed-emails";

// Defense-in-depth behind src/proxy.ts. The proxy is the optimistic,
// every-request gate (redirect to sign-in / blocked), but per the Next.js
// auth guide it must not be the *only* line of defense: a future middleware
// bug or a deploy that drops proxy.ts would otherwise expose every route
// handler and page. So each handler and page re-checks both conditions
// here — signed in AND on ALLOWED_SIGNIN_EMAILS — right before touching data.

type SessionUser = NonNullable<
  Awaited<ReturnType<typeof auth.getSession>>["data"]
>["user"];

export type AuthResult =
  | { status: "ok"; user: SessionUser }
  | { status: "unauthenticated" }
  | { status: "forbidden" };

export async function getAuthorizedUser(): Promise<AuthResult> {
  const { data: session } = await auth.getSession();
  if (!session?.user) return { status: "unauthenticated" };
  if (!isAllowedEmail(session.user.email)) return { status: "forbidden" };
  return { status: "ok", user: session.user };
}

// For route handlers: returns the user, or a ready-to-return 401/403.
export async function requireApiUser(): Promise<
  { user: SessionUser; response: null } | { user: null; response: NextResponse }
> {
  const result = await getAuthorizedUser();
  if (result.status === "ok") return { user: result.user, response: null };
  if (result.status === "forbidden") {
    return { user: null, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user: null, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
}

// For server components: returns the user or redirects (never renders).
export async function requirePageUser(): Promise<SessionUser> {
  const result = await getAuthorizedUser();
  if (result.status === "unauthenticated") redirect("/auth/sign-in");
  if (result.status === "forbidden") redirect("/auth/blocked");
  return result.user;
}

// Cheap CSRF backstop for state-changing routes. The session cookie is
// SameSite=Lax (Neon Auth default), which already blocks cross-site POSTs
// from carrying it; this rejects any request whose browser-set Origin
// doesn't match the host we were served on, in case that ever changes.
// Origin is absent on same-origin GETs and some non-browser clients, so
// only its *presence with a mismatch* is treated as an attack.
export function rejectCrossOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return null;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  if (originHost !== host) {
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }
  return null;
}
