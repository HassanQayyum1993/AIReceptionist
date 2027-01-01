import { createAdminClient } from "@/lib/supabase/admin";
import type { Business, Faq, Service } from "@/lib/business";
import { businessRef } from "@/lib/uplift/auth";
import { uplift, upliftConfigured, type AssistantBody } from "@/lib/uplift/client";
import { buildAssistantInstructions, greetingInstructions } from "@/lib/uplift/prompt";
import { providerConfig } from "@/lib/uplift/providers";
import { toolDefinitions } from "@/lib/uplift/tools";

type Admin = ReturnType<typeof createAdminClient>;

/** Booking and message tools need the tool webhook connection from the Uplift portal. */
export function toolsConnectionId() {
  const id = process.env.UPLIFT_TOOLS_CONNECTION_ID?.trim();
  return id && !id.startsWith("YOUR-") && process.env.UPLIFT_WEBHOOK_SECRET ? id : undefined;
}

/** The stored Uplift assistant for one business, built from its current settings. */
export function buildAssistant(business: Business, services: Service[], faqs: Faq[]): AssistantBody {
  const connectionId = toolsConnectionId();
  const ref = businessRef(business.id);
  return {
    name: `${business.name || "Receptionist"}`.slice(0, 60),
    description: `AI receptionist for business ${business.id}`,
    public: false,
    config: {
      agent: {
        instructions: buildAssistantInstructions(business, services, faqs, { tools: !!connectionId, businessRef: ref }),
        initialGreeting: true,
        greetingInstructions: greetingInstructions(business),
        tools: connectionId ? toolDefinitions(services, connectionId, ref) : [],
      },
      // Seconds a browser has to join with its token.
      session: { ttl: 600, roomPrefix: "recep" },
      ...providerConfig(),
      noiseCancellation: { enabled: true },
    },
  };
}

export async function loadKnowledge(admin: Admin, businessId: string) {
  const [{ data: services }, { data: faqs }] = await Promise.all([
    admin
      .from("services")
      .select("id,name,description,price,duration_minutes")
      .eq("business_id", businessId)
      .order("position")
      .returns<Service[]>(),
    admin.from("faqs").select("question,answer").eq("business_id", businessId).order("position").returns<Faq[]>(),
  ]);
  return { services: services ?? [], faqs: faqs ?? [] };
}

/**
 * Creates or updates the business's Uplift assistant and publishes it, so phone calls and
 * test calls use the latest settings. Returns the assistant id.
 */
export async function syncAssistant(businessId: string, admin: Admin = createAdminClient()): Promise<string> {
  if (!upliftConfigured()) throw new Error("UPLIFT_API_KEY is not set");
  const { data: business } = await admin.from("businesses").select("*").eq("id", businessId).maybeSingle<Business>();
  if (!business) throw new Error("Business not found");
  const { services, faqs } = await loadKnowledge(admin, businessId);
  const body = buildAssistant(business, services, faqs);

  let id = business.uplift_assistant_id ?? "";
  if (id) {
    try {
      await uplift.updateAssistant(id, body);
    } catch (e) {
      // The assistant was deleted in the portal: make a new one.
      if ((e as { status?: number }).status === 404) id = "";
      else throw e;
    }
  }
  if (!id) {
    id = (await uplift.createAssistant(body)).realtimeAssistantId;
    await admin.from("businesses").update({ uplift_assistant_id: id }).eq("id", businessId);
  }
  await uplift.publish(id);
  return id;
}

/** Settings saves call this. A failed sync never blocks the save; the next save or test call retries. */
export async function syncAssistantQuietly(businessId: string) {
  if (!upliftConfigured()) return;
  try {
    await syncAssistant(businessId);
  } catch (e) {
    console.error("Uplift assistant sync failed", e);
  }
}
