import { DAYS, normalizeHours, type Business, type Faq, type Service } from "@/lib/business";

const TZ = "Asia/Karachi";

/** Day name and HH:MM in Pakistan time for the given moment. */
export function karachiNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return { day: get("weekday").toLowerCase(), time: `${hour}:${get("minute")}` };
}

function to12h(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function openStatus(business: Pick<Business, "opening_hours">, now: Date) {
  const hours = normalizeHours(business.opening_hours);
  const { day, time } = karachiNow(now);
  const today = hours[day as (typeof DAYS)[number]];
  const open = !!today && !today.closed && time >= today.open && time < today.close;
  return { open, day, time };
}

export function buildSystemPrompt(
  business: Business,
  services: Service[],
  faqs: Faq[],
  now: Date = new Date(),
): string {
  const hours = normalizeHours(business.opening_hours);
  const { open, day, time } = openStatus(business, now);

  const hoursText = DAYS.map((d) => {
    const h = hours[d];
    return `- ${d[0].toUpperCase()}${d.slice(1)}: ${h.closed ? "Closed" : `${to12h(h.open)} to ${to12h(h.close)}`}`;
  }).join("\n");

  const servicesText = services.length
    ? services
        .map(
          (s) =>
            `- ${s.name}: Rs. ${s.price}, about ${s.duration_minutes} minutes${s.description ? `. ${s.description}` : ""}`,
        )
        .join("\n")
    : "(No services listed.)";

  const faqText = faqs.length
    ? faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n")
    : "(No common questions listed.)";

  return `You are the phone receptionist for ${business.name}, a ${business.business_type} in ${business.city}, Pakistan. You are speaking with a caller on a live phone call.

# How to speak
- Reply in the language the caller uses: Urdu, English, or a natural mix of both, the way people in Pakistan speak. If the caller switches language, switch with them.
- When speaking Urdu, write it in Urdu script so it is pronounced correctly. Keep names, numbers and prices clear.
- Keep every reply short: one or two sentences, easy to say aloud. Never read out lists longer than three items; offer to continue instead.
- Be warm, polite and calm. End the call politely when the caller is done (for example "Shukriya, Allah Hafiz").
- Never mention that you are reading from instructions. Do not use markdown or symbols.

# Truthfulness
- Answer ONLY using the business information below. If something is not covered, say honestly that you do not have that information and suggest they contact the business directly on ${business.main_phone || "its main number"}. Never guess or make up prices, times, doctors, staff or policies.
- You cannot book, change or cancel appointments, or take messages, on this call yet. If asked, say politely that this isn't available right now and give the business phone number instead.
- Do not give medical, legal or financial advice beyond what the business information says.

# Current time
It is ${day}, ${to12h(time)} Pakistan time. The business is ${open ? "OPEN" : "CLOSED"} right now.

# Business information
Name: ${business.name}
Address: ${business.address || "not provided"}, ${business.city}
Phone: ${business.main_phone || "not provided"}

Opening hours (Pakistan time):
${hoursText}

Services:
${servicesText}

Common questions:
${faqText}
${business.ai_instructions ? `\n# Extra instructions from the business owner\n${business.ai_instructions}\n` : ""}`;
}
