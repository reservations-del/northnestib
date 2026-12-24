import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { isAllowedEmail } from "@/lib/allowed-emails";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";

const authMiddleware = auth.middleware({ loginUrl: "/auth/sign-in" });

// Session-level backstop on top of the Neon Auth webhook (see
// src/app/api/webhooks/neon-auth/route.ts): the webhook blocks new
// accounts from being created, but an already-existing account (created
// before this was set up, or before an address was removed from
// ALLOWED_SIGNIN_EMAILS) still has a valid session. This catches that case
// on every request, so removing an address takes effect immediately.
const EXEMPT_PATHS = ["/auth/blocked"];

export default async function proxy(request: NextRequest) {
  // Harsh rate limit on the auth/OAuth endpoints (sign-in, callback, session).
  // Keyed by IP since there's no trusted session yet at this point.
  if (request.nextUrl.pathname.startsWith("/api/auth")) {
    const limited = await enforceRateLimit("auth", clientIp(request));
    if (limited) return limited;
  }

  const response = await authMiddleware(request);

  // auth.middleware already decided to redirect (not signed in) — respect it.
  if (response.headers.get("location")) return response;

  if (EXEMPT_PATHS.some((path) => request.nextUrl.pathname.startsWith(path))) {
    return response;
  }

  const { data: session } = await auth.getSession();
  if (session?.user && !isAllowedEmail(session.user.email)) {
    const blocked = NextResponse.redirect(new URL("/auth/blocked", request.url));
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === "set-cookie") blocked.headers.append(key, value);
    });
    return blocked;
  }

  return response;
}

export const config = {
  // Excludes /api/webhooks: Neon Auth calls that endpoint server-to-server
  // with no user session, so it must stay reachable without auth. Its own
  // request is authenticated separately, by signature (verify-neon-webhook.ts).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/webhooks).*)"],
};
