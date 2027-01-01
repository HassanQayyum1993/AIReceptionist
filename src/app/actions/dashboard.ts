"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isHm, isYmd, pkDate } from "@/lib/time";
import type { SaveResult } from "@/app/actions/business";

async function context() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: business } = await supabase.from("businesses").select("id").eq("owner_id", user.id).maybeSingle();
  if (!business) return null;
  return { supabase, businessId: business.id as string };
}

const apptSchema = z.object({
  id: z.string().uuid().optional(),
  service_id: z.string().uuid("Choose a service."),
  customer_name: z.string().trim().min(1, "Enter the customer's name."),
  customer_phone: z.string().trim(),
  date: z.string().refine(isYmd, "Enter a valid date."),
  time: z.string().refine(isHm, "Enter a valid time."),
  notes: z.string().trim(),
});

/** Add (no id) or edit an appointment by hand. Owners may book any time, e.g. a walk-in outside the usual rules. */
export async function saveAppointment(input: z.input<typeof apptSchema>): Promise<SaveResult> {
  const parsed = apptSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { data: service } = await ctx.supabase
    .from("services")
    .select("id,name,duration_minutes")
    .eq("id", parsed.data.service_id)
    .eq("business_id", ctx.businessId)
    .maybeSingle();
  if (!service) return { error: "Choose a service." };

  const start = pkDate(parsed.data.date, parsed.data.time);
  const fields = {
    service_id: service.id,
    service_name: service.name,
    customer_name: parsed.data.customer_name,
    customer_phone: parsed.data.customer_phone,
    starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + service.duration_minutes * 60_000).toISOString(),
    notes: parsed.data.notes,
    updated_at: new Date().toISOString(),
  };
  const { error } = parsed.data.id
    ? await ctx.supabase.from("appointments").update(fields).eq("id", parsed.data.id).eq("business_id", ctx.businessId)
    : await ctx.supabase.from("appointments").insert({ ...fields, business_id: ctx.businessId, source: "owner" });
  return error ? { error: "Could not save. Please try again." } : {};
}

const statusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["booked", "cancelled", "completed", "no_show"]),
});

export async function setAppointmentStatus(input: z.input<typeof statusSchema>): Promise<SaveResult> {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { error: "Something went wrong." };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase
    .from("appointments")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("business_id", ctx.businessId);
  return error ? { error: "Could not save. Please try again." } : {};
}

export async function setMessageHandled(id: string, handled: boolean): Promise<SaveResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Something went wrong." };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase
    .from("messages")
    .update({ status: handled ? "handled" : "new" })
    .eq("id", id)
    .eq("business_id", ctx.businessId);
  return error ? { error: "Could not save. Please try again." } : {};
}

export async function setReceptionistOn(on: boolean): Promise<SaveResult> {
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase.from("businesses").update({ receptionist_on: on }).eq("id", ctx.businessId);
  return error ? { error: "Could not save. Please try again." } : {};
}
