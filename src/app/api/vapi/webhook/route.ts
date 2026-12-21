import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildAssistantConfig } from "@/lib/vapi/assistant";
import { verifyBusinessSignature, verifySharedSecret } from "@/lib/vapi/auth";
import { dialedNumber, parseEndOfCallReport } from "@/lib/vapi/report";
import type { Business, Faq, Service } from "@/lib/business";

export const dynamic = "force-dynamic";

async function loadBusiness(admin: ReturnType<typeof createAdminClient>, filter: { id?: string; phone?: string }) {
  let q = admin.from("businesses").select("*");
  q = filter.id ? q.eq("id", filter.id) : q.eq("ai_phone_number", filter.phone ?? "");
  const { data } = await q.maybeSingle<Business>();
  return data;
}

export async function POST(request: NextRequest) {
  const url = request.nextUrl;
  const key = url.searchParams.get("key");
  const businessParam = url.searchParams.get("b");
  const sig = url.searchParams.get("sig");

  const hasSharedSecret = verifySharedSecret(key, request.headers.get("x-vapi-secret"));
  const hasBusinessSig = !!businessParam && verifyBusinessSignature(businessParam, sig);
  if (!hasSharedSecret && !hasBusinessSig) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { message?: { type?: string } & Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const message = body.message;
  if (!message?.type) return NextResponse.json({});

  if (message.type === "assistant-request") {
    const admin = createAdminClient();
    // Only the phone number's own server URL (shared secret) may ask for an assistant.
    if (!hasSharedSecret) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const business = await loadBusiness(admin, { phone: dialedNumber(message) });
    if (!business) {
      return NextResponse.json({ error: "Sorry, this number is not available right now." });
    }
    const [{ data: services }, { data: faqs }] = await Promise.all([
      admin.from("services").select("name,description,price,duration_minutes").eq("business_id", business.id).order("position").returns<Service[]>(),
      admin.from("faqs").select("question,answer").eq("business_id", business.id).order("position").returns<Faq[]>(),
    ]);
    return NextResponse.json({ assistant: buildAssistantConfig(business, services ?? [], faqs ?? []) });
  }

  if (message.type === "end-of-call-report") {
    const admin = createAdminClient();
    const parsed = parseEndOfCallReport(message);
    if (!parsed.vapi_call_id) return NextResponse.json({ error: "Missing call id" }, { status: 400 });

    // A signed URL pins the business; the shared secret falls back to metadata or the dialed number.
    let businessId = hasBusinessSig ? businessParam : null;
    if (!businessId) businessId = parsed.businessIdFromMetadata;
    if (!businessId) businessId = (await loadBusiness(admin, { phone: dialedNumber(message) }))?.id ?? null;
    if (!businessId) return NextResponse.json({ error: "Unknown business" }, { status: 422 });

    const { businessIdFromMetadata: _unused, ...row } = parsed;
    void _unused;
    const { error } = await admin
      .from("calls")
      .upsert({ ...row, business_id: businessId }, { onConflict: "vapi_call_id" });
    if (error) return NextResponse.json({ error: "Could not save call" }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // Other server messages (status updates etc.) need no action.
  return NextResponse.json({});
}
