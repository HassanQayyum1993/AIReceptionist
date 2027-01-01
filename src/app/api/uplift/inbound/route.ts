import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Business } from "@/lib/business";
import { phoneKey } from "@/lib/time";
import { callInstructions } from "@/lib/uplift/prompt";
import { syncAssistant } from "@/lib/uplift/sync";
import { readSignedBody } from "@/lib/uplift/webhook";

export const dynamic = "force-dynamic";

/**
 * Uplift calls this when someone rings one of our numbers, before the AI answers (10 second limit).
 * We pick the business by the dialed number and answer with its assistant plus this call's notes.
 */
export async function POST(request: NextRequest) {
  const read = await readSignedBody(request);
  if ("response" in read) return read.response;
  const body = read.body;
  if (body?.type !== "call.inbound") return NextResponse.json({});

  const callId = String(body.call?.callId ?? "");
  const to = String(body.call?.to ?? "");
  const from = String(body.call?.from ?? "");
  const admin = createAdminClient();

  // Numbers can be saved as +92..., 92... or 0...; compare the last 10 digits.
  const key = phoneKey(to);
  const { data: candidates } = await admin.from("businesses").select("*").not("ai_phone_number", "is", null);
  const business = ((candidates ?? []) as Business[]).find((b) => key && phoneKey(b.ai_phone_number ?? "") === key);
  if (!business) {
    console.warn("Uplift inbound call to unknown number", to);
    return NextResponse.json({ reject: true });
  }

  let assistantId = business.uplift_assistant_id ?? "";
  if (!assistantId) {
    try {
      assistantId = await syncAssistant(business.id, admin);
    } catch (e) {
      console.error("Could not create the Uplift assistant during a call", e);
      return NextResponse.json({ reject: true });
    }
  }

  if (callId) {
    await admin
      .from("call_routes")
      .upsert({ call_id: callId, business_id: business.id, caller_number: from }, { onConflict: "call_id" });
  }

  // Pakistani numbers read more naturally in local form (0300...).
  const callerLocal = from.replace(/^\+92/, "0");
  return NextResponse.json({
    assistantId,
    additionalInstructions: callInstructions(business, new Date(), {
      callerNumber: callerLocal,
      unavailable: !business.receptionist_on,
    }),
  });
}
