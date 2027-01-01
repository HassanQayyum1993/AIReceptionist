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
  /** The number the caller is ringing from, when known (phone calls). */
  callerNumber?: string;
  /** Whether booking and message tools are connected for this call. */
  tools?: boolean;
};

/** Dates for the next two weeks, so the AI can turn "next Thursday" into a date. */
function calendarText(now: Date) {
  const today = pkParts(now).date;
  return Array.from({ length: 15 }, (_, i) => {
    const d = addDays(today, i);
    return `- ${d}: ${spokenDate(d)}${i === 0 ? " (today)" : i === 1 ? " (tomorrow)" : ""}`;
  }).join("\n");
}

function bookingRules(callerNumber: string) {
  const caller = callerNumber
    ? `The caller is calling from ${callerNumber}.`
    : "The caller's number is not known, so always ask for it.";
  return `# Appointments
${caller}
- To book: ask which service and when. Then call check_availability before suggesting or agreeing to any time. Only offer times it says are free.
- If the time is not free, offer the 2 or 3 nearest_free_times it returns, in a natural way.
- Ask for the caller's name. Confirm the phone number: use the calling number unless they want another one. Read numbers back digit by digit.
- Before booking, read the booking back and ask for a yes, for example: "So that's a haircut, Thursday at 4 pm, for Ahmed. Shall I confirm?" Only call book_appointment after they say yes.
- Bookings are possible from today up to ${BOOKING_WINDOW_DAYS} days ahead, and not within the next hour.
- To change or cancel: call find_appointments with the caller's number (or the number they booked with), confirm which appointment, then use reschedule_appointment (after check_availability and their yes) or cancel_appointment (after their yes).
- Say dates and times naturally, like "Thursday at 4 pm". Never read out ids.

# Messages
- Offer to take a message when you can't answer a question, when the caller asks to speak to a person, the owner or a doctor, or for complaints and urgent issues.
- Collect their name, confirm the phone number to call back (the calling number unless they give another), and ask the reason in their own words. Mark it urgent for complaints or anything urgent.
- Call take_message, then tell them: "Someone from the team will call you back." Don't promise a time.
- You cannot transfer calls to a person.`;
}

export function buildSystemPrompt(
  business: Business,
  services: Service[],
  faqs: Faq[],
  now: Date = new Date(),
  options: PromptOptions = {},
): string {
  const hours = normalizeHours(business.opening_hours);
  const { open, time } = openStatus(business, now);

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
- Answer ONLY using the business information below. If something is not covered, say honestly that you do not have that information${options.tools ? " and offer to take a message" : ` and suggest they contact the business directly on ${business.main_phone || "its main number"}`}. Never guess or make up prices, times, doctors, staff or policies.
${
  options.tools
    ? "- Never say an appointment is booked, changed or cancelled, or that a message was taken, unless the tool said it worked."
    : "- You cannot book, change or cancel appointments, or take messages, on this call. If asked, say politely that this isn't available right now and give the business phone number instead."
}
- Do not give medical, legal or financial advice beyond what the business information says.

# Current time
It is ${spokenDate(pkParts(now).date)}, ${to12h(time)} Pakistan time. The business is ${open ? "OPEN" : "CLOSED"} right now.

Upcoming dates:
${calendarText(now)}
${options.tools ? `\n${bookingRules(options.callerNumber ?? "")}\n` : ""}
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
