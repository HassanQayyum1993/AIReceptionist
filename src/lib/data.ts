import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Business, Faq, Service } from "@/lib/business";

export async function getBusinessData() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle<Business>();
  if (!business) redirect("/login");

  const [{ data: services }, { data: faqs }] = await Promise.all([
    supabase
      .from("services")
      .select("id,name,description,price,duration_minutes")
      .eq("business_id", business.id)
      .order("position")
      .returns<Service[]>(),
    supabase
      .from("faqs")
      .select("id,question,answer")
      .eq("business_id", business.id)
      .order("position")
      .returns<Faq[]>(),
  ]);

  return { business, services: services ?? [], faqs: faqs ?? [], email: user.email ?? "" };
}
