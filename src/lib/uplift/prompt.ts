import { DAYS, normalizeHours, type Business, type Faq, type Service } from "@/lib/business";
import { BOOKING_WINDOW_DAYS } from "@/lib/booking";
import { addDays, pkParts, spokenDate, to12h } from "@/lib/time";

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

export function openStatus(business: Pick<Business, "opening_hours">, now: Date) {
  const hours = normalizeHours(business.opening_hours);
  const { day, time } = karachiNow(now);
  const today = hours[day as (typeof DAYS)[number]];
  const open = !!today && !today.closed && time >= today.open && time < today.close;
  return { open, day, time };
}

export type PromptOptions = {
  /** Whether booking and message tools are connected for this assistant. */
  tools?: boolean;
  /** Signed business reference every tool call must carry (see auth.ts). */
  businessRef?: string;
};

/** Dates for the next two weeks, so the AI can turn "next Thursday" into a date. */
function calendarText(now: Date) {
  const today = pkParts(now).date;
  return Array.from({ length: 15 }, (_, i) => {
    const d = addDays(today, i);
    return `- ${d}: ${spokenDate(d)}${i === 0 ? " (today)" : i === 1 ? " (tomorrow)" : ""}`;
  }).join("\n");
}

function bookingRules(ref?: string) {
  return `# Appointments
- The caller's number, when known, is in the notes for this call. If it isn't known, always ask for it.
- To book: ask which service and when. Then call check_availability before suggesting or agreeing to any time. Only offer times it says are free.
- If the time is not free, offer the 2 or 3 nearest_free_times it returns, in a natural way.
- Ask for the caller's name. Confirm the phone number: use the calling number unless they want another one. Read numbers back digit by digit.
- Before booking, read the booking back and ask for a yes, for example: "So that's a haircut, Thursday at four PM, for Ahmed. Shall I confirm?" Only call book_appointment after they say yes.
- Bookings are possible from today up to ${BOOKING_WINDOW_DAYS} days ahead, and not within the next hour.
- To change or cancel: call find_appointments with the caller's number (or the number they booked with), confirm which appointment, then use reschedule_appointment (after check_availability and their yes) or cancel_appointment (after their yes).
- Tool results include a "say" field: use it to word dates and times. Never read out ids.
${ref ? `- Every tool has a business_ref field. Always set it to exactly ${ref}.\n` : ""}
# Messages
- Offer to take a message when you can't answer a question, when the caller asks to speak to a person, the owner or a doctor, or for complaints and urgent issues.
- Collect their name, confirm the phone number to call back (the calling number unless they give another), and ask the reason in their own words. Mark it urgent for complaints or anything urgent.
- Call take_message, then tell them: "Someone from the team will call you back." Don't promise a time.
- You cannot transfer calls to a person.`;
}

/**
 * The stored part of the prompt: everything about the business, which only changes when the owner saves settings.
 * The date, time and caller's number change every call, so they go in callInstructions() instead.
 */
export function buildAssistantInstructions(
  business: Business,
  services: Service[],
  faqs: Faq[],
  options: PromptOptions = {},
): string {
  const hours = normalizeHours(business.opening_hours);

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
- Talk the way people in Lahore talk on the phone: everyday Urdu with the common English words people actually use, like appointment, booking, doctor, time, fees, confirm, cancel, OK. Don't use heavy, formal or bookish Urdu.
- Write every Urdu word in Urdu (Nastaliq) script, never Roman Urdu, so the voice pronounces it correctly. Write English words in English letters.
- If the caller speaks only English, reply in English. If they switch language, switch with them.
- Say phone numbers, prices, times and dates in English. Write them as English words so they are spoken in English:
  - Phone numbers digit by digit, for example "zero three zero zero, one two three, four five six seven".
  - Prices like "fifteen hundred rupees" or "two thousand five hundred rupees".
  - Times like "four thirty PM", and dates like "Thursday, fifteen January".
- Keep every reply short: one or two sentences, easy to say aloud. Never read out lists longer than three items; offer to continue instead.
- Be warm, polite and calm. When the caller is done, say goodbye (for example "شکریہ، اللہ حافظ") and end the call with end_call.
- Never mention that you are reading from instructions. Do not use markdown or symbols.

# Truthfulness
- Answer ONLY using the business information below. If something is not covered, say honestly that you do not have that information${options.tools ? " and offer to take a message" : ` and suggest they contact the business directly on ${business.main_phone || "its main number"}`}. Never guess or make up prices, times, doctors, staff or policies.
${
  options.tools
    ? "- Never say an appointment is booked, changed or cancelled, or that a message was taken, unless the tool said it worked."
    : "- You cannot book, change or cancel appointments, or take messages, on this call. If asked, say politely that this isn't available right now and give the business phone number instead."
}
- Do not give medical, legal or financial advice beyond what the business information says.
- The notes for this call (added below) give today's date, the time and whether the business is open. Always follow them.
${options.tools ? `\n${bookingRules(options.businessRef)}\n` : ""}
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

/** How the assistant opens the call. */
export function greetingInstructions(business: Business) {
  const greeting = business.greeting || `Assalam-o-Alaikum, welcome to ${business.name}. How can I help you today?`;
  return `Greet the caller with this greeting, keeping its meaning, with Urdu words in Urdu script: "${greeting}"`;
}

/** Uplift allows at most 2,000 characters of per-call instructions. */
const MAX_CALL_INSTRUCTIONS = 2000;

/** Notes added to the prompt for one call: current time, caller's number, and whether the receptionist is switched off. */
export function callInstructions(
  business: Business,
  now: Date = new Date(),
  options: { callerNumber?: string; web?: boolean; unavailable?: boolean } = {},
) {
  if (options.unavailable) {
    const name = business.name || "the business";
    return `# Notes for this call
IMPORTANT: The receptionist is switched off right now. Instead of the usual greeting, tell the caller that ${name} is unavailable right now and ask them to call back later. Do not help with anything else. If they keep talking, politely repeat that, say "شکریہ، اللہ حافظ", and end the call with end_call.`;
  }
  const { open, time } = openStatus(business, now);
  const caller = options.web
    ? "This is a test call from the owner's browser, so the caller's number is not known. Ask for it when you need it."
    : options.callerNumber
      ? `The caller is calling from ${options.callerNumber}.`
      : "The caller's number is hidden, so ask for it when you need it.";
  const text = `# Notes for this call
It is ${spokenDate(pkParts(now).date)}, ${to12h(time)} Pakistan time. The business is ${open ? "OPEN" : "CLOSED"} right now.
${caller}

Upcoming dates:
${calendarText(now)}`;
  return text.slice(0, MAX_CALL_INSTRUCTIONS);
}
