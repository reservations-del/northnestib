import { NextResponse } from "next/server";
import { verifyNeonWebhook } from "@/lib/verify-neon-webhook";
import { isAllowedEmail } from "@/lib/allowed-emails";

// Registered in Neon console → Auth → Configuration → Webhooks, for the
// `user.before_create` event. Neon calls this before creating an account
// for a new sign-in; returning { allowed: false } stops the account from
// ever being created, so a non-allowlisted email never gets past Google's
// consent screen into a usable session.
export async function POST(request: Request) {
  const rawBody = await request.text();

  let payload: { event_type?: string; user?: { email?: string } };
  try {
    payload = await verifyNeonWebhook(rawBody, request.headers);
  } catch (err) {
    console.error("Neon Auth webhook signature verification failed:", err);
    return NextResponse.json({ allowed: false, error_code: "INVALID_SIGNATURE" }, { status: 401 });
  }

  if (payload.event_type !== "user.before_create") {
    return NextResponse.json({ allowed: true });
  }

  if (!isAllowedEmail(payload.user?.email)) {
    return NextResponse.json({
      allowed: false,
      error_message: "This Google account isn't authorized for northnest-db.",
      error_code: "EMAIL_NOT_ALLOWED",
    });
  }

  return NextResponse.json({ allowed: true });
}
