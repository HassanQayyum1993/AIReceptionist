"use server";

import { getBusinessData } from "@/lib/data";
import { uplift, upliftConfigured } from "@/lib/uplift/client";
import { callInstructions } from "@/lib/uplift/prompt";
import { syncAssistant, toolsConnectionId } from "@/lib/uplift/sync";

export type TestCallSession =
  | { ok: true; token: string; wsUrl: string; saved: boolean }
  | { ok: false; error: string };

/**
 * Publishes the owner's latest settings to their Uplift assistant, then gets a one-time
 * LiveKit token so the browser can talk to it. The Uplift API key never leaves the server.
 */
export async function getTestCallSession(): Promise<TestCallSession> {
  if (!upliftConfigured()) return { ok: false, error: "Voice calls aren't connected yet (missing Uplift API key)." };
  const { business } = await getBusinessData();
  try {
    const assistantId = await syncAssistant(business.id);
    const session = await uplift.webSession(assistantId, {
      participantName: "owner-test",
      additionalInstructions: callInstructions(business, new Date(), { web: true }),
    });
    const base = process.env.APP_URL ?? "";
    // Calls are saved by the events webhook, which Uplift can only reach on a public https address.
    return { ok: true, token: session.token, wsUrl: session.wsUrl, saved: base.startsWith("https://") && !!toolsConnectionId() };
  } catch (e) {
    console.error("Uplift test call failed", e);
    return { ok: false, error: "Couldn't start the test call with Uplift. Check the Uplift keys and try again." };
  }
}
