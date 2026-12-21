import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Signature that ties a webhook URL to one business, so the URL can be shown to that owner's browser safely. */
export function signBusiness(businessId: string) {
  const secret = process.env.VAPI_WEBHOOK_SECRET ?? "";
  return createHmac("sha256", secret).update(businessId).digest("hex");
}

export function verifyBusinessSignature(businessId: string, sig: string | null) {
  if (!process.env.VAPI_WEBHOOK_SECRET || !sig) return false;
  return safeEqual(signBusiness(businessId), sig);
}

/** The shared secret configured on the Vapi phone number's server URL (?key=...) or X-Vapi-Secret header. */
export function verifySharedSecret(key: string | null, header: string | null) {
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  if (!secret) return false;
  return (!!key && safeEqual(key, secret)) || (!!header && safeEqual(header, secret));
}
