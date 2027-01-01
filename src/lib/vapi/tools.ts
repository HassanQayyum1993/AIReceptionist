/* eslint-disable @typescript-eslint/no-explicit-any */
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Business, Service } from "@/lib/business";
import { checkSlot, freeSlotsOn, nearestFreeSlots, REASON_TEXT, type Busy, type Slot } from "@/lib/booking";
import { alertRecipient, appointmentEmail, messageEmail, sendEmail } from "@/lib/email";
import { phoneKey, pkDate, pkParts, spokenDate, to12h } from "@/lib/time";

type Admin = ReturnType<typeof createAdminClient>;

export type ToolContext = {
  admin: Admin;
  business: Business;
  services: Service[];
  vapiCallId: string;
  callerNumber: string;
  now: Date;
};

/** Tool definitions given to the Vapi assistant. `serverUrl` is where Vapi posts the tool calls. */
export function toolDefinitions(services: Service[], serverUrl: string) {
  const serviceNames = services.map((s) => s.name).filter(Boolean);
  const service = serviceNames.length
    ? { type: "string", enum: serviceNames, description: "The service, exactly as listed." }
    : { type: "string", description: "The service name." };
  const date = { type: "string", description: "Date in YYYY-MM-DD (Pakistan time)." };
  const time = { type: "string", description: "Start time in 24-hour HH:MM (Pakistan time), e.g. 16:30." };
  const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({
    type: "function",
    async: false,
    function: { name, description, parameters: { type: "object", properties, required } },
    server: { url: serverUrl },
  });
  return [
    fn(
      "check_availability",
      "Check whether a service can be booked at a date and time. Leave out time to hear free times on that date. Always call this before offering or booking a time.",
      { service, date, time },
      ["service", "date"],
    ),
    fn(
      "book_appointment",
      "Book an appointment. Only call after reading the details back to the caller and they said yes.",
      {
        service,
        date,
        time,
        customer_name: { type: "string", description: "The caller's name." },
        customer_phone: { type: "string", description: "Phone number for the booking. Use the calling number unless they gave another." },
        notes: { type: "string", description: "Anything extra the caller mentioned, such as first visit." },
      },
      ["service", "date", "time", "customer_name", "customer_phone"],
    ),
    fn(
      "find_appointments",
      "Find the caller's upcoming appointments by phone number, to change or cancel one.",
      { customer_phone: { type: "string", description: "Phone number the booking was made with. Use the calling number unless they gave another." } },
      ["customer_phone"],
    ),
    fn(
      "reschedule_appointment",
      "Move an existing appointment to a new date and time. Only call after the caller confirmed the new time.",
      { appointment_id: { type: "string", description: "The id from find_appointments." }, date, time },
      ["appointment_id", "date", "time"],
    ),
    fn(
      "cancel_appointment",
      "Cancel an existing appointment. Only call after the caller confirmed they want to cancel it.",
      { appointment_id: { type: "string", description: "The id from find_appointments." } },
      ["appointment_id"],
    ),
    fn(
      "take_message",
      "Take a message for the business team, who will call the caller back. Only call once you have their name, confirmed phone number and reason.",
      {
        caller_name: { type: "string", description: "The caller's name." },
        phone: { type: "string", description: "Number to call back. Use the calling number unless they gave another." },
        reason: { type: "string", description: "Why they called, in their own words (keep Urdu as Urdu)." },
        urgent: { type: "boolean", description: "True for complaints or urgent issues." },
      },
      ["caller_name", "phone", "reason", "urgent"],
    ),
  ];
}

function findService(services: Service[], name: unknown) {
  const n = String(name ?? "").trim().toLowerCase();
  if (!n) return undefined;
  return (
    services.find((s) => s.name.toLowerCase() === n) ??
    services.find((s) => s.name.toLowerCase().includes(n) || n.includes(s.name.toLowerCase()))
  );
}

const spoken = (s: Slot) => `${spokenDate(s.date)} at ${to12h(s.time)}`;
const spokenAt = (iso: string) => spoken(pkParts(new Date(iso)));

async function busyFor(ctx: ToolContext, excludeId?: string): Promise<Busy[]> {
  const today = pkParts(ctx.now).date;
  let q = ctx.admin
    .from("appointments")
    .select("id,starts_at,ends_at")
    .eq("business_id", ctx.business.id)
    .eq("status", "booked")
    .gte("ends_at", pkDate(today, "00:00").toISOString());
  if (excludeId) q = q.neq("id", excludeId);
  const { data } = await q;
  return (data ?? []) as Busy[];
}

function unavailable(ctx: ToolContext, busy: Busy[], slot: Slot, duration: number, reason: keyof typeof REASON_TEXT) {
  const alternatives = nearestFreeSlots(ctx.business.opening_hours, ctx.business.capacity, busy, slot, duration, ctx.now);
  return {
    available: false,
    reason: REASON_TEXT[reason],
    nearest_free_times: alternatives.map((s) => ({ date: s.date, time: s.time, say: spoken(s) })),
  };
}

async function notify(ctx: ToolContext, subject: string, html: string) {
  const to = await alertRecipient(ctx.admin, ctx.business);
  await sendEmail(to, subject, html);
}

async function checkAvailability(ctx: ToolContext, args: any) {
  const svc = findService(ctx.services, args.service);
  if (!svc) return { error: "Unknown service. Ask which of the listed services they want." };
  const busy = await busyFor(ctx);
  if (!args.time) {
    const free = freeSlotsOn(ctx.business.opening_hours, ctx.business.capacity, busy, String(args.date), svc.duration_minutes, ctx.now);
    if (!free.length) return unavailable(ctx, busy, { date: String(args.date), time: "12:00" }, svc.duration_minutes, "full");
    // Spread a few options across the day rather than listing every 15 minutes.
    const step = Math.max(1, Math.floor(free.length / 4));
    const picks = free.filter((_, i) => i % step === 0).slice(0, 4);
    return { available: true, free_times: picks.map((s) => ({ date: s.date, time: s.time, say: spoken(s) })), total_free_times: free.length };
  }
  const slot = { date: String(args.date), time: String(args.time) };
  const res = checkSlot(ctx.business.opening_hours, ctx.business.capacity, busy, slot, svc.duration_minutes, ctx.now);
  if (!res.ok) return unavailable(ctx, busy, slot, svc.duration_minutes, res.reason);
  return { available: true, say: `${svc.name}, ${spoken(slot)}` };
}

async function bookAppointment(ctx: ToolContext, args: any) {
  const svc = findService(ctx.services, args.service);
  if (!svc) return { error: "Unknown service. Ask which of the listed services they want." };
  const name = String(args.customer_name ?? "").trim();
  const phone = String(args.customer_phone ?? "").trim() || ctx.callerNumber;
  if (!name) return { error: "Ask for the caller's name first." };
  if (!phoneKey(phone)) return { error: "Ask for a phone number first." };

  const slot = { date: String(args.date), time: String(args.time) };
  const busy = await busyFor(ctx);
  const res = checkSlot(ctx.business.opening_hours, ctx.business.capacity, busy, slot, svc.duration_minutes, ctx.now);
  if (!res.ok) return { booked: false, ...unavailable(ctx, busy, slot, svc.duration_minutes, res.reason) };

  const start = pkDate(slot.date, slot.time);
  const { data, error } = await ctx.admin
    .from("appointments")
    .insert({
      business_id: ctx.business.id,
      service_id: svc.id ?? null,
      service_name: svc.name,
      customer_name: name,
      customer_phone: phone,
      starts_at: start.toISOString(),
      ends_at: new Date(start.getTime() + svc.duration_minutes * 60_000).toISOString(),
      notes: String(args.notes ?? "").trim(),
      source: "ai",
      vapi_call_id: ctx.vapiCallId || null,
    })
    .select("id")
    .single();
  if (error || !data) return { booked: false, error: "The booking could not be saved. Offer to take a message instead." };

  const email = appointmentEmail("booked", {
    customer_name: name,
    customer_phone: phone,
    service_name: svc.name,
    when: spoken(slot),
    business_name: ctx.business.name,
  });
  await notify(ctx, email.subject, email.html);
  return { booked: true, appointment_id: data.id, say: `${svc.name}, ${spoken(slot)}, for ${name}` };
}

async function findAppointments(ctx: ToolContext, args: any) {
  const key = phoneKey(String(args.customer_phone ?? "") || ctx.callerNumber);
  if (!key) return { error: "Ask for the phone number the booking was made with." };
  const { data } = await ctx.admin
    .from("appointments")
    .select("id,service_name,customer_name,customer_phone,starts_at")
    .eq("business_id", ctx.business.id)
    .eq("status", "booked")
    .gte("starts_at", ctx.now.toISOString())
    .order("starts_at")
    .limit(50);
  const mine = (data ?? []).filter((a) => phoneKey(a.customer_phone) === key).slice(0, 5);
  if (!mine.length) return { appointments: [], note: "No upcoming appointments found for that number." };
  return {
    appointments: mine.map((a) => ({
      appointment_id: a.id,
      service: a.service_name,
      name: a.customer_name,
      say: `${a.service_name}, ${spokenAt(a.starts_at)}, for ${a.customer_name}`,
    })),
  };
}

async function loadOwnAppointment(ctx: ToolContext, id: unknown) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id ?? ""))) return null;
  const { data } = await ctx.admin
    .from("appointments")
    .select("id,service_id,service_name,customer_name,customer_phone,starts_at,ends_at,status")
    .eq("id", String(id))
    .eq("business_id", ctx.business.id)
    .maybeSingle();
  return data;
}

async function rescheduleAppointment(ctx: ToolContext, args: any) {
  const appt = await loadOwnAppointment(ctx, args.appointment_id);
  if (!appt || appt.status !== "booked") return { error: "Appointment not found. Use find_appointments first." };
  const duration = Math.round((Date.parse(appt.ends_at) - Date.parse(appt.starts_at)) / 60_000);
  const slot = { date: String(args.date), time: String(args.time) };
  const busy = await busyFor(ctx, appt.id);
  const res = checkSlot(ctx.business.opening_hours, ctx.business.capacity, busy, slot, duration, ctx.now);
  if (!res.ok) return { moved: false, ...unavailable(ctx, busy, slot, duration, res.reason) };

  const start = pkDate(slot.date, slot.time);
  const { error } = await ctx.admin
    .from("appointments")
    .update({
      starts_at: start.toISOString(),
      ends_at: new Date(start.getTime() + duration * 60_000).toISOString(),
      vapi_call_id: ctx.vapiCallId || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", appt.id);
  if (error) return { moved: false, error: "The change could not be saved. Offer to take a message instead." };

  const email = appointmentEmail("moved", {
    customer_name: appt.customer_name,
    customer_phone: appt.customer_phone,
    service_name: appt.service_name,
    when: spoken(slot),
    previous: spokenAt(appt.starts_at),
    business_name: ctx.business.name,
  });
  await notify(ctx, email.subject, email.html);
  return { moved: true, say: `${appt.service_name}, now ${spoken(slot)}` };
}

async function cancelAppointment(ctx: ToolContext, args: any) {
  const appt = await loadOwnAppointment(ctx, args.appointment_id);
  if (!appt || appt.status !== "booked") return { error: "Appointment not found. Use find_appointments first." };
  const { error } = await ctx.admin
    .from("appointments")
    .update({ status: "cancelled", vapi_call_id: ctx.vapiCallId || null, updated_at: new Date().toISOString() })
    .eq("id", appt.id);
  if (error) return { cancelled: false, error: "The cancellation could not be saved. Offer to take a message instead." };

  const email = appointmentEmail("cancelled", {
    customer_name: appt.customer_name,
    customer_phone: appt.customer_phone,
    service_name: appt.service_name,
    when: spokenAt(appt.starts_at),
    business_name: ctx.business.name,
  });
  await notify(ctx, email.subject, email.html);
  return { cancelled: true, say: `${appt.service_name}, ${spokenAt(appt.starts_at)}` };
}

async function takeMessage(ctx: ToolContext, args: any) {
  const row = {
    business_id: ctx.business.id,
    caller_name: String(args.caller_name ?? "").trim(),
    phone: String(args.phone ?? "").trim() || ctx.callerNumber,
    reason: String(args.reason ?? "").trim(),
    urgent: args.urgent === true || args.urgent === "true",
    vapi_call_id: ctx.vapiCallId || null,
  };
  if (!row.reason) return { error: "Ask why they are calling first." };
  const { error } = await ctx.admin.from("messages").insert(row);
  if (error) return { saved: false, error: "The message could not be saved. Give them the business phone number instead." };
  const email = messageEmail({ ...row, business_name: ctx.business.name });
  await notify(ctx, email.subject, email.html);
  return { saved: true, say: "Someone from the team will call you back." };
}

const HANDLERS: Record<string, (ctx: ToolContext, args: any) => Promise<unknown>> = {
  check_availability: checkAvailability,
  book_appointment: bookAppointment,
  find_appointments: findAppointments,
  reschedule_appointment: rescheduleAppointment,
  cancel_appointment: cancelAppointment,
  take_message: takeMessage,
};

/** The tool calls in a Vapi `tool-calls` message, with arguments parsed. */
export function parseToolCalls(message: any): { id: string; name: string; args: any }[] {
  const list: any[] = Array.isArray(message?.toolCallList)
    ? message.toolCallList
    : Array.isArray(message?.toolWithToolCallList)
      ? message.toolWithToolCallList.map((t: any) => t.toolCall)
      : [];
  return list.filter(Boolean).map((c) => {
    let args = c.function?.arguments ?? c.arguments ?? {};
    if (typeof args === "string") {
      try {
        args = JSON.parse(args);
      } catch {
        args = {};
      }
    }
    return { id: String(c.id ?? ""), name: String(c.function?.name ?? c.name ?? ""), args: args ?? {} };
  });
}

export async function runTool(ctx: ToolContext, name: string, args: any) {
  const handler = HANDLERS[name];
  if (!handler) return { error: `Unknown tool ${name}` };
  try {
    return await handler(ctx, args);
  } catch (e) {
    console.error("Tool failed", name, e);
    return { error: "Something went wrong. Apologise and offer to take a message." };
  }
}
