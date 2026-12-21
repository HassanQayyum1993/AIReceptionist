import type { Business, Faq, Service } from "@/lib/business";
import { signBusiness } from "@/lib/vapi/auth";
import { buildSystemPrompt } from "@/lib/vapi/prompt";

/**
 * ALL provider choices live here so they are easy to swap while we test Urdu quality.
 * These are starting points, not final: the first real test calls decide the transcriber and voice.
 */
export const PROVIDERS = {
  model: { provider: "openai", model: "gpt-4o", temperature: 0.3 },
  transcriber: { provider: "deepgram", model: "nova-3", language: "multi" },
  voice: { provider: "11labs", voiceId: "21m00Tcm4TlvDq8ikWAM", model: "eleven_multilingual_v2" },
} as const;

export function webhookUrl(businessId: string) {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}/api/vapi/webhook?b=${businessId}&sig=${signBusiness(businessId)}`;
}

/** A complete transient Vapi assistant for one business, built from its current settings. */
export function buildAssistantConfig(
  business: Business,
  services: Service[],
  faqs: Faq[],
  now: Date = new Date(),
) {
  return {
    name: business.name.slice(0, 40) || "Receptionist",
    firstMessage:
      business.greeting || `Assalam-o-Alaikum, welcome to ${business.name}. How can I help you today?`,
    model: {
      ...PROVIDERS.model,
      messages: [{ role: "system", content: buildSystemPrompt(business, services, faqs, now) }],
    },
    transcriber: PROVIDERS.transcriber,
    voice: PROVIDERS.voice,
    artifactPlan: { recordingEnabled: true },
    analysisPlan: {
      summaryPlan: {
        enabled: true,
        messages: [
          {
            role: "system",
            content:
              "Summarise this phone call to a business in 2-3 short English sentences: who called, what they wanted, and how it ended.",
          },
          { role: "user", content: "Here is the transcript:\n\n{{transcript}}\n\n" },
        ],
      },
    },
    serverMessages: ["end-of-call-report", "status-update"],
    server: { url: webhookUrl(business.id) },
    metadata: { businessId: business.id },
  };
}
