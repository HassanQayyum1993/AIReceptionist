"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DAYS } from "@/lib/business";
import { syncAssistantQuietly } from "@/lib/uplift/sync";

export type SaveResult = { error?: string };

async function context() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) return null;
  return { supabase, businessId: business.id as string };
}

function progress(nextStep?: number) {
  // Step 6 (test your receptionist) is the last step; completing setup is a separate action.
  return nextStep ? { setup_step: Math.min(nextStep, 6) } : {};
}

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Business name is required."),
  business_type: z.enum(["clinic", "salon", "office", "school", "other"]),
  address: z.string().trim(),
  city: z.string().trim().min(1, "City is required."),
  main_phone: z.string().trim().min(1, "Business phone number is required."),
});

export async function saveDetails(input: z.input<typeof detailsSchema>, nextStep?: number): Promise<SaveResult> {
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase
    .from("businesses")
    .update({ ...parsed.data, ...progress(nextStep) })
    .eq("id", ctx.businessId);
  if (error) return { error: "Could not save. Please try again." };
  // Keep the Uplift assistant in step with what the owner just saved.
  await syncAssistantQuietly(ctx.businessId);
  return {};
}

const time = z.string().regex(/^\d{2}:\d{2}$/, "Enter valid times.");
const hoursSchema = z
  .record(
    z.enum(DAYS),
    z.object({ closed: z.boolean(), open: time, close: time }),
  )
  .superRefine((hours, ctx) => {
    for (const d of DAYS) {
      const h = hours[d];
      if (h && !h.closed && h.open >= h.close) {
        ctx.addIssue({ code: "custom", message: `Closing time must be after opening time on ${d}.` });
      }
    }
  });

export async function saveHours(input: z.input<typeof hoursSchema>, nextStep?: number): Promise<SaveResult> {
  const parsed = hoursSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase
    .from("businesses")
    .update({ opening_hours: parsed.data, ...progress(nextStep) })
    .eq("id", ctx.businessId);
  if (error) return { error: "Could not save. Please try again." };
  // Keep the Uplift assistant in step with what the owner just saved.
  await syncAssistantQuietly(ctx.businessId);
  return {};
}

const servicesSchema = z.array(
  z.object({
    name: z.string().trim().min(1, "Every service needs a name."),
    description: z.string().trim(),
    price: z.number().int("Price must be a whole number of rupees.").min(0, "Price can't be negative."),
    duration_minutes: z.number().int().min(5, "Duration must be at least 5 minutes.").max(720),
  }),
);

export async function saveServices(input: z.input<typeof servicesSchema>, nextStep?: number): Promise<SaveResult> {
  const parsed = servicesSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error: delError } = await ctx.supabase.from("services").delete().eq("business_id", ctx.businessId);
  if (delError) return { error: "Could not save. Please try again." };
  if (parsed.data.length) {
    const { error } = await ctx.supabase
      .from("services")
      .insert(parsed.data.map((s, i) => ({ ...s, business_id: ctx.businessId, position: i })));
    if (error) return { error: "Could not save. Please try again." };
  }
  if (nextStep) await ctx.supabase.from("businesses").update(progress(nextStep)).eq("id", ctx.businessId);
  await syncAssistantQuietly(ctx.businessId);
  return {};
}

const faqsSchema = z.array(z.object({ question: z.string().trim(), answer: z.string().trim() }));

export async function saveFaqs(input: z.input<typeof faqsSchema>, nextStep?: number): Promise<SaveResult> {
  const parsed = faqsSchema.safeParse(input);
  if (!parsed.success) return { error: "Please check your questions." };
  // Rows without both a question and an answer are skipped.
  const rows = parsed.data.filter((f) => f.question && f.answer);
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error: delError } = await ctx.supabase.from("faqs").delete().eq("business_id", ctx.businessId);
  if (delError) return { error: "Could not save. Please try again." };
  if (rows.length) {
    const { error } = await ctx.supabase
      .from("faqs")
      .insert(rows.map((f, i) => ({ ...f, business_id: ctx.businessId, position: i })));
    if (error) return { error: "Could not save. Please try again." };
  }
  if (nextStep) await ctx.supabase.from("businesses").update(progress(nextStep)).eq("id", ctx.businessId);
  await syncAssistantQuietly(ctx.businessId);
  return {};
}

const greetingSchema = z.object({
  greeting: z.string().trim().min(1, "Please enter a greeting."),
  ai_instructions: z.string().trim(),
});

export async function saveGreeting(input: z.input<typeof greetingSchema>, nextStep?: number): Promise<SaveResult> {
  const parsed = greetingSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase
    .from("businesses")
    .update({ ...parsed.data, ...progress(nextStep) })
    .eq("id", ctx.businessId);
  if (error) return { error: "Could not save. Please try again." };
  // Keep the Uplift assistant in step with what the owner just saved.
  await syncAssistantQuietly(ctx.businessId);
  return {};
}

const extrasSchema = z.object({
  alert_email: z.string().trim().pipe(z.union([z.literal(""), z.email("Enter a valid alert email.")])),
  capacity: z.number().int().min(1, "Capacity must be at least 1.").max(100),
});

export async function saveExtras(input: z.input<typeof extrasSchema>): Promise<SaveResult> {
  const parsed = extrasSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase.from("businesses").update(parsed.data).eq("id", ctx.businessId);
  if (error) return { error: "Could not save. Please try again." };
  // Keep the Uplift assistant in step with what the owner just saved.
  await syncAssistantQuietly(ctx.businessId);
  return {};
}

export async function completeSetup(): Promise<SaveResult> {
  const ctx = await context();
  if (!ctx) return { error: "Please log in again." };
  const { error } = await ctx.supabase.from("businesses").update({ setup_completed: true }).eq("id", ctx.businessId);
  return error ? { error: "Could not finish setup. Please try again." } : {};
}
