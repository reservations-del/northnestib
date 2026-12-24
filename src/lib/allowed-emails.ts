// The fixed list of Gmail addresses allowed to sign in to this tool.
// Enforced in three places: the Neon Auth webhook (blocks account creation
// at signup — see src/app/api/webhooks/neon-auth/route.ts), src/proxy.ts
// (blocks any already-existing session on every request, so removing an
// address here takes effect immediately without deleting their account),
// and src/lib/auth/require-user.ts (re-checked inside every route handler
// and page, so the proxy is not the only line of defense).
function parseAllowedEmails(): Set<string> {
  const raw = process.env.ALLOWED_SIGNIN_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return parseAllowedEmails().has(email.trim().toLowerCase());
}
