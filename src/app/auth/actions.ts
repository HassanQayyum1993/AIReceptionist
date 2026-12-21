"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { defaultGreeting, defaultHours } from "@/lib/business";

export type FormState = { error?: string; message?: string } | undefined;

const credentials = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Incorrect email or password." };
  redirect("/");
}

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Please enter your name." };
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { data: { name } },
  });
  if (error) return { error: error.message };
  if (!data.user || !data.session) {
    return {
      message:
        "Account created. Check your email to confirm it, then log in.",
    };
  }

  const { error: bizError } = await supabase.from("businesses").insert({
    owner_id: data.user.id,
    owner_name: name,
    alert_email: parsed.data.email,
    greeting: defaultGreeting(""),
    opening_hours: defaultHours(),
  });
  if (bizError) return { error: "Could not create your business. Please try again." };
  redirect("/setup");
}

export async function forgotPassword(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = z.string().trim().email().safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  return { message: "If that email has an account, a reset link is on its way." };
}

export async function resetPassword(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const password = z.string().min(8, "Password must be at least 8 characters.").safeParse(formData.get("password"));
  if (!password.success) return { error: password.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { error: "This reset link has expired. Request a new one." };
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
