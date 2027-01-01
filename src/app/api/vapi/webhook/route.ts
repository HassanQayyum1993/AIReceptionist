import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildAssistantConfig, buildUnavailableAssistant } from "@/lib/vapi/assistant";
import { verifyBusinessSignature, verifySharedSecret } from "@/lib/vapi/auth";
import { callerNumber, dialedNumber, parseEndOfCallReport } from "@/lib/vapi/report";
import { parseToolCalls, runTool } from "@/lib/vapi/tools";
import type { Business, Faq, Service } from "@/lib/business";

export const dynamic = "force-dynamic";

type Admin = ReturnType<typeof createAdminClient>;

async function loadBusiness(admin: Admin, filter: { id?: string; phone?: string }) {
  if (!filter.id && !filter.phone) return null;
  let q = admin.from("businesses").select("*");
  q = filter.id ? q.eq("id", filter.id) : q.eq("ai_phone_number", filter.phone ?? "");
  const { data } = await q.maybeSingle<Business>();
  return data;
}

async function loadKnowledge(admin: Admin, businessId: string) {
  const [{ data: services }, { data: faqs }] = await Promise.all([
    admin.from("services").select("id,name,description,price,duration_minutes").eq("business_id", businessId).order("position").returns<Service[]>(),
    admin.from("faqs").select("question,answer").eq("business_id", businessId).order("position").returns<Faq[]>(),
  ]);
  return { services: services ?? [], faqs: faqs ?? [] };
}

/** A signed URL pins the business; the shared secret falls back to assistant metadata, then the dialed number. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveBusinessId(admin: Admin, message: any, signedBusiness: string | null) {
  if (signedBusiness) return signedBusiness;
  const fromMetadata =
    message?.assistant?.metadata?.businessId ?? message?.call?.assistant?.metadata?.businessId ?? message?.call?.metadata?.businessId;
  if (typeof fromMetadata === "string" && fromMetadata) return fromMetadata;
  return (await loadBusiness(admin, { phone: dialedNumber(message) }))?.id ?? null;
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
  const signedBusiness = hasBusinessSig ? businessParam : null;

  if (message.type === "assistant-request") {
    const admin = createAdminClient();
    // Only the phone number's own server URL (shared secret) may ask for an assistant.
    if (!hasSharedSecret) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const business = await loadBusiness(admin, { phone: dialedNumber(message) });
    if (!business) {
      return NextResponse.json({ error: "Sorry, this number is not available right now." });
    }
    if (!business.receptionist_on) {
      return NextResponse.json({ assistant: buildUnavailableAssistant(business) });
    }
    const { services, faqs } = await loadKnowledge(admin, business.id);
    return NextResponse.json({
      assistant: buildAssistantConfig(business, services, faqs, new Date(), callerNumber(message)),
    });
  }

  if (message.type === "tool-calls") {
    const admin = createAdminClient();
    const calls = parseToolCalls(message);
    const businessId = await resolveBusinessId(admin, message, signedBusiness);
    const business = businessId ? await loadBusiness(admin, { id: businessId }) : null;
    if (!business) {
      return NextResponse.json({
        results: calls.map((c) => ({ toolCallId: c.id, result: JSON.stringify({ error: "Business not found." }) })),
      });
    }
    const { services } = await loadKnowledge(admin, business.id);
    const ctx = {
      admin,
      business,
      services,
      vapiCallId: String((message.call as { id?: string } | undefined)?.id ?? ""),
      callerNumber: callerNumber(message),
      now: new Date(),
    };
    const results = [];
    // One at a time, so two bookings in the same message can't both take the last slot.
    for (const c of calls) {
      results.push({ toolCallId: c.id, result: JSON.stringify(await runTool(ctx, c.name, c.args)) });
    }
    return NextResponse.json({ results });
  }

  if (message.type === "end-of-call-report") {
    const admin = createAdminClient();
    const parsed = parseEndOfCallReport(message);
    if (!parsed.vapi_call_id) return NextResponse.json({ error: "Missing call id" }, { status: 400 });

    const businessId = await resolveBusinessId(admin, message, signedBusiness);
    if (!businessId) return NextResponse.json({ error: "Unknown business" }, { status: 422 });

    // What the AI did on this call decides the outcome: a booking beats a message beats a plain answer.
    const [{ count: apptCount }, { count: msgCount }] = await Promise.all([
      admin.from("appointments").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("vapi_call_id", parsed.vapi_call_id),
      admin.from("messages").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("vapi_call_id", parsed.vapi_call_id),
    ]);
    const outcome = apptCount ? "booked" : msgCount ? "message" : parsed.outcome;

    const { businessIdFromMetadata: _unused, ...row } = parsed;
    void _unused;
    const { data: saved, error } = await admin
      .from("calls")
      .upsert({ ...row, outcome, business_id: businessId }, { onConflict: "vapi_call_id" })
      .select("id")
      .single();
    if (error || !saved) return NextResponse.json({ error: "Could not save call" }, { status: 500 });

    await Promise.all([
      admin.from("appointments").update({ call_id: saved.id }).eq("business_id", businessId).eq("vapi_call_id", parsed.vapi_call_id),
      admin.from("messages").update({ call_id: saved.id }).eq("business_id", businessId).eq("vapi_call_id", parsed.vapi_call_id),
    ]);
    return NextResponse.json({ ok: true });
  }

  // Other server messages (status updates etc.) need no action.
  return NextResponse.json({});
}
