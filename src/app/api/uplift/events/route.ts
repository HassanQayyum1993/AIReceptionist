import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { uplift } from "@/lib/uplift/client";
import { parseSession } from "@/lib/uplift/report";
import { readSignedBody } from "@/lib/uplift/webhook";

export const dynamic = "force-dynamic";

/**
 * Uplift's event webhook. On `call.completed` we fetch the transcript and timings and save the call
 * to the Calls page. Other events are acknowledged and ignored. Uplift retries on 5xx, so a failed
 * save returns 500.
 */
export async function POST(request: NextRequest) {
  const read = await readSignedBody(request);
  if ("response" in read) return read.response;
  const body = read.body;
  if (body?.eventType !== "call.completed") return NextResponse.json({ ok: true });

  const callId = String(body.data?.callId ?? body.data?.sessionId ?? "");
  if (!callId) return NextResponse.json({ ok: true });
  const admin = createAdminClient();

  const { data: route } = await admin.from("call_routes").select("business_id,caller_number").eq("call_id", callId).maybeSingle();
  let businessId: string | null = route?.business_id ?? null;
  if (!businessId && body.assistantId) {
    const { data } = await admin.from("businesses").select("id").eq("uplift_assistant_id", String(body.assistantId)).maybeSingle();
    businessId = data?.id ?? null;
  }
  if (!businessId) return NextResponse.json({ ok: true, note: "Unknown business" });

  const [detail, status] = await Promise.all([
    uplift.sessionDetail(callId).catch((e) => (console.error("Uplift session detail failed", e), null)),
    uplift.sessionStatus(callId).catch((e) => (console.error("Uplift session status failed", e), null)),
  ]);
  if (!detail && !status) return NextResponse.json({ error: "Could not read the call from Uplift" }, { status: 500 });

  const parsed = parseSession(callId, detail, status, route);

  // What the AI did on this call decides the outcome: a booking beats a message beats a plain answer.
  const [{ count: apptCount }, { count: msgCount }] = await Promise.all([
    admin.from("appointments").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("vapi_call_id", callId),
    admin.from("messages").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("vapi_call_id", callId),
  ]);
  const outcome = apptCount ? "booked" : msgCount ? "message" : parsed.outcome;

  const { data: saved, error } = await admin
    .from("calls")
    .upsert({ ...parsed, outcome, business_id: businessId }, { onConflict: "vapi_call_id" })
    .select("id")
    .single();
  if (error || !saved) return NextResponse.json({ error: "Could not save call" }, { status: 500 });

  await Promise.all([
    admin.from("appointments").update({ call_id: saved.id }).eq("business_id", businessId).eq("vapi_call_id", callId),
    admin.from("messages").update({ call_id: saved.id }).eq("business_id", businessId).eq("vapi_call_id", callId),
  ]);
  return NextResponse.json({ ok: true });
}
