"use server";

import { getBusinessData } from "@/lib/data";
import { buildAssistantConfig } from "@/lib/vapi/assistant";

export type TestCallConfig =
  | { ok: true; publicKey: string; assistant: ReturnType<typeof buildAssistantConfig> }
  | { ok: false; error: string };

/** Builds the owner's own receptionist config for the in-browser test call. */
export async function getTestCallConfig(): Promise<TestCallConfig> {
  const publicKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
  if (!publicKey || publicKey.startsWith("YOUR-")) {
    return { ok: false, error: "Voice calls aren't connected yet (missing Vapi key)." };
  }
  const { business, services, faqs } = await getBusinessData();
  return { ok: true, publicKey, assistant: buildAssistantConfig(business, services, faqs) };
}
