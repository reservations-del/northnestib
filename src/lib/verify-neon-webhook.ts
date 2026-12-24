import crypto from "node:crypto";

// Verifies a Neon Auth webhook's detached-JWS signature per
// https://neon.com/docs/auth/guides/webhooks — Neon signs
// `${timestamp}.${base64url(rawBody)}` and sends the result as a detached
// JWS (`header..signature`) in X-Neon-Signature, keyed by X-Neon-Signature-Kid
// against Neon Auth's own JWKS endpoint.
export async function verifyNeonWebhook(rawBody: string, headers: Headers) {
  const signature = headers.get("x-neon-signature");
  const kid = headers.get("x-neon-signature-kid");
  const timestamp = headers.get("x-neon-timestamp");
  if (!signature || !kid || !timestamp) {
    throw new Error("Missing Neon webhook signature headers");
  }

  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  if (!jwksUrl) throw new Error("NEON_AUTH_JWKS_URL is not set");

  const res = await fetch(jwksUrl);
  const jwks = await res.json();
  const jwk = jwks.keys.find((k: { kid: string }) => k.kid === kid);
  if (!jwk) throw new Error(`Key ${kid} not found in JWKS`);

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });

  const [headerB64, emptyPayload, signatureB64] = signature.split(".");
  if (emptyPayload !== "") throw new Error("Expected detached JWS");

  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signaturePayload = `${timestamp}.${payloadB64}`;
  const signaturePayloadB64 = Buffer.from(signaturePayload, "utf8").toString("base64url");
  const signingInput = `${headerB64}.${signaturePayloadB64}`;

  const isValid = crypto.verify(
    null,
    Buffer.from(signingInput),
    publicKey,
    Buffer.from(signatureB64, "base64url"),
  );
  if (!isValid) throw new Error("Invalid webhook signature");

  const ageMs = Date.now() - parseInt(timestamp, 10);
  if (Number.isNaN(ageMs) || ageMs > 5 * 60 * 1000) {
    throw new Error("Webhook timestamp too old");
  }

  return JSON.parse(rawBody);
}
