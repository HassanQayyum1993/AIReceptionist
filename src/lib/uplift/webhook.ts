/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse, type NextRequest } from "next/server";
import { verifyUpliftSignature } from "@/lib/uplift/auth";

/** Reads and verifies a signed Uplift webhook. Returns the parsed body, or a response to send back. */
export async function readSignedBody(request: NextRequest): Promise<{ body: any } | { response: NextResponse }> {
  const raw = await request.text();
  if (!verifyUpliftSignature(request.headers.get("x-uplift-ai-signature"), raw)) {
    return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  try {
    const body = JSON.parse(raw);
    // The portal's Test button sends a signed ping.
    if (body?.type === "ping") return { response: NextResponse.json({ ok: true }) };
    return { body };
  } catch {
    return { response: NextResponse.json({ error: "Invalid JSON" }, { status: 400 }) };
  }
}
