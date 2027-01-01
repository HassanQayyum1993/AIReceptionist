import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function secret() {
  return process.env.UPLIFT_WEBHOOK_SECRET ?? "";
}

/**
 * Checks Uplift's `x-uplift-ai-signature: t=<unix seconds>,v1=<hex>` header:
 * HMAC-SHA256 of `${t}.${rawBody}` with the signing secret, at most five minutes old.
 * Use the same signing secret for the inbound, tools and events webhooks in the Uplift portal.
 */
export function verifyUpliftSignature(header: string | null, rawBody: string, now = Date.now()) {
  const key = secret();
  if (!key || !header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(t) || !v1) return false;
  if (Math.abs(now / 1000 - t) > 5 * 60) return false;
  const expected = createHmac("sha256", key).update(`${parts.t}.${rawBody}`).digest("hex");
  return safeEqual(expected, v1);
}

/**
 * A reference that ties a tool call to one business. Uplift's tool requests don't say which assistant
 * is calling on browser test calls, so each business's tools carry this value as a fixed argument.
 * It's signed, so a caller can't talk the AI into using another business's reference.
 */
export function businessRef(businessId: string) {
  const sig = createHmac("sha256", secret()).update(`biz:${businessId}`).digest("hex").slice(0, 16);
  return `${businessId}.${sig}`;
}

export function businessFromRef(ref: unknown): string | null {
  const s = String(ref ?? "");
  const i = s.indexOf(".");
  if (i < 0 || !secret()) return null;
  const id = s.slice(0, i);
  return /^[0-9a-f-]{36}$/i.test(id) && safeEqual(businessRef(id), s) ? id : null;
}
