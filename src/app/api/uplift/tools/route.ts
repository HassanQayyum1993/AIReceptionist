import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Business } from "@/lib/business";
import { businessFromRef } from "@/lib/uplift/auth";
import { loadKnowledge } from "@/lib/uplift/sync";
import { runTool } from "@/lib/uplift/tools";
import { readSignedBody } from "@/lib/uplift/webhook";

export const dynamic = "force-dynamic";

/**
 * Uplift's webhook tools post here: { tool, args, call: { callId, customerPhoneNumber } }.
 * Whatever JSON we return is what the AI hears back. Uplift waits at most 10 seconds and never retries,
 * so errors come back as a normal reply the AI can explain.
 */
export async function POST(request: NextRequest) {
  const read = await readSignedBody(request);
  if ("response" in read) return read.response;
  const body = read.body;
  const tool = String(body?.tool ?? body?.name ?? "");
  const args = (body?.args ?? body?.arguments ?? {}) as Record<string, unknown>;
  const callId = String(body?.call?.callId ?? body?.callId ?? "");
  const admin = createAdminClient();

  // Phone calls: the inbound webhook recorded which business the call is for.
  // Browser test calls have no route, so fall back to the signed business_ref argument.
  let businessId: string | null = null;
  let routedCaller = "";
  if (callId) {
    const { data: route } = await admin.from("call_routes").select("business_id,caller_number").eq("call_id", callId).maybeSingle();
    businessId = route?.business_id ?? null;
    routedCaller = route?.caller_number ?? "";
  }
  businessId ??= businessFromRef(args.business_ref);

  const { data: business } = businessId
    ? await admin.from("businesses").select("*").eq("id", businessId).maybeSingle<Business>()
    : { data: null };
  if (!business) return NextResponse.json({ status: "error", error: "Business not found." });

  const { services } = await loadKnowledge(admin, business.id);
  const result = await runTool(
    {
      admin,
      business,
      services,
      callId,
      callerNumber: String(body?.call?.customerPhoneNumber ?? routedCaller ?? ""),
      now: new Date(),
    },
    tool,
    args,
  );
  return NextResponse.json(result);
}
