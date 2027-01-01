import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getBusinessData } from "@/lib/data";
import { ReceptionistSwitch } from "@/components/receptionist-switch";
import { AiNumber } from "@/components/ai-number";
import { addDays, pkDate, pkParts, spokenDate, to12h } from "@/lib/time";

type Upcoming = { id: string; service_name: string; customer_name: string; starts_at: string };

export default async function HomePage() {
  const { business } = await getBusinessData();
  const supabase = await createClient();
  const now = new Date();
  const today = pkParts(now).date;
  const dayStart = pkDate(today, "00:00").toISOString();
  const dayEnd = pkDate(addDays(today, 1), "00:00").toISOString();

  const [calls, bookings, newMessages, upcoming] = await Promise.all([
    supabase.from("calls").select("id", { count: "exact", head: true }).eq("business_id", business.id).gte("started_at", dayStart).lt("started_at", dayEnd),
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "booked").gte("starts_at", dayStart).lt("starts_at", dayEnd),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "new"),
    supabase
      .from("appointments")
      .select("id,service_name,customer_name,starts_at")
      .eq("business_id", business.id)
      .eq("status", "booked")
      .gte("starts_at", now.toISOString())
      .lt("starts_at", dayEnd)
      .order("starts_at")
      .limit(10)
      .returns<Upcoming[]>(),
  ]);

  const stats = [
    { label: "Calls today", value: calls.count ?? 0, href: "/calls" },
    { label: "Bookings today", value: bookings.count ?? 0, href: "/appointments" },
    { label: "New messages", value: newMessages.count ?? 0, href: "/messages?status=new" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Assalam-o-Alaikum{business.owner_name ? `, ${business.owner_name}` : ""}</h1>
        <p className="text-sm text-muted-foreground">{spokenDate(today)}</p>
      </div>

      <ReceptionistSwitch on={!!business.receptionist_on} hasNumber={!!business.ai_phone_number} />

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-lg border bg-background p-3 text-center hover:bg-muted/40 sm:p-4">
            <p className="text-2xl font-semibold sm:text-3xl">{s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.label}</p>
          </Link>
        ))}
      </div>

      <AiNumber number={business.ai_phone_number} />

      <section className="rounded-lg border bg-background p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Coming up today</h2>
          <Link href="/appointments" className="text-sm text-muted-foreground underline">All appointments</Link>
        </div>
        {(upcoming.data ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No more appointments today.</p>
        ) : (
          <ul className="mt-3 divide-y">
            {(upcoming.data ?? []).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="font-medium">{to12h(pkParts(new Date(a.starts_at)).time)}</span>
                <span className="flex-1 truncate">{a.service_name} · {a.customer_name}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
