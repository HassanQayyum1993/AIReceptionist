import type { Business, Faq, Service } from "@/lib/business";
import { signBusiness } from "@/lib/vapi/auth";
import { buildSystemPrompt } from "@/lib/vapi/prompt";
import { toolDefinitions } from "@/lib/vapi/tools";

/**
 * ALL provider choices live here so they are easy to swap while we test Urdu quality.
 * These are starting points, not final: the first real test calls decide the transcriber and voice.
 */
export const PROVIDERS = {
  model: { provider: "openai", model: "gpt-4o", temperature: 0.3 },
  transcriber: { provider: "deepgram", model: "nova-3", language: "multi" },
  voice: { provider: "11labs", voiceId: "21m00Tcm4TlvDq8ikWAM", model: "eleven_multilingual_v2" },
} as const;

/**
 * Vapi rejects the whole call unless the webhook URL is https, so on a local run
 * (http://localhost) there is no webhook: the call works, but isn't saved to the Calls page.
 */
export function webhookUrl(businessId: string) {
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  if (!base.startsWith("https://") || !process.env.VAPI_WEBHOOK_SECRET) return undefined;
  return `${base}/api/vapi/webhook?b=${businessId}&sig=${signBusiness(businessId)}`;
}

/**
 * A complete transient Vapi assistant for one business, built from its current settings.
 * Booking and message tools need the webhook, so they are only attached when the app is online (https).
 */
export function buildAssistantConfig(
  business: Business,
  services: Service[],
  faqs: Faq[],
  now: Date = new Date(),
  callerNumber = "",
) {
  const url = webhookUrl(business.id);
  return {
    name: business.name.slice(0, 40) || "Receptionist",
    firstMessage:
      business.greeting || `Assalam-o-Alaikum, welcome to ${business.name}. How can I help you today?`,
    model: {
      ...PROVIDERS.model,
      messages: [
        { role: "system", content: buildSystemPrompt(business, services, faqs, now, { callerNumber, tools: !!url }) },
      ],
      // endCall lets the AI hang up politely once the caller is done.
      tools: [{ type: "endCall" }, ...(url ? toolDefinitions(services, url) : [])],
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
    serverMessages: ["end-of-call-report", "status-update", "tool-calls"],
    ...(url ? { server: { url } } : {}),
    metadata: { businessId: business.id },
  };
}

/**
 * What callers hear while the owner has switched the receptionist off:
 * a short "unavailable" message, then the call ends.
 */
export function buildUnavailableAssistant(business: Business) {
  const name = business.name || "the business";
  return {
    name: "Unavailable",
    firstMessage: `Assalam-o-Alaikum, you have reached ${name}. We are unavailable right now, please call back later. Shukriya, Allah Hafiz.`,
    model: {
      ...PROVIDERS.model,
      messages: [
        {
          role: "system",
          content: `You have already told the caller that ${name} is unavailable and asked them to call back later. Do not help with anything else. If they speak, politely repeat that and say goodbye, then end the call.`,
        },
      ],
      tools: [{ type: "endCall" }],
    },
    transcriber: PROVIDERS.transcriber,
    voice: PROVIDERS.voice,
    endCallMessage: "Shukriya, Allah Hafiz.",
    maxDurationSeconds: 30,
    serverMessages: [],
    metadata: { businessId: business.id, unavailable: true },
  };
}
