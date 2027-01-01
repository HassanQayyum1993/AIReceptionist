import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getBusinessData } from "@/lib/data";
import { AppointmentForm, AppointmentRow, type Appointment } from "@/components/appointments";
import { addDays, isYmd, pkDate, pkParts, spokenDate, weekday } from "@/lib/time";

/** Monday of the week containing `date`. */
function weekStart(date: string) {
  const idx = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].indexOf(weekday(date));
  return addDays(date, -idx);
}

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>;
}) {
  const params = await searchParams;
  const view = params.view === "week" ? "week" : "day";
  const today = pkParts(new Date()).date;
  const date = isYmd(params.date) ? params.date : today;
  const from = view === "week" ? weekStart(date) : date;
  const days = view === "week" ? 7 : 1;
  const to = addDays(from, days);

  const { business, services } = await getBusinessData();
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("id,service_id,service_name,customer_name,customer_phone,starts_at,ends_at,status,notes,source,call_id")
    .eq("business_id", business.id)
    .gte("starts_at", pkDate(from, "00:00").toISOString())
    .lt("starts_at", pkDate(to, "00:00").toISOString())
    .order("starts_at")
    .returns<Appointment[]>();
  const appts = data ?? [];

  const step = view === "week" ? 7 : 1;
  const link = (d: string, v = view) => ({ pathname: "/appointments", query: { view: v, date: d } });
  const dayList = Array.from({ length: days }, (_, i) => addDays(from, i));
  const title =
    view === "week" ? `Week of ${spokenDate(from)}` : date === today ? `Today, ${spokenDate(date)}` : spokenDate(date);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Appointments</h1>
        <div className="flex gap-1">
          {(["day", "week"] as const).map((v) => (
            <Link
              key={v}
              href={link(date, v)}
              className={`rounded-full border px-3 py-1 text-sm capitalize ${view === v ? "bg-foreground text-background" : "bg-background"}`}
            >
              {v}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Link href={link(addDays(date, -step))} className="rounded-md border bg-background px-3 py-1.5 text-sm" aria-label="Previous">←</Link>
        <div className="text-center">
          <p className="font-medium">{title}</p>
          {date !== today && (
            <Link href={link(today)} className="text-xs text-muted-foreground underline">Back to today</Link>
          )}
        </div>
        <Link href={link(addDays(date, step))} className="rounded-md border bg-background px-3 py-1.5 text-sm" aria-label="Next">→</Link>
      </div>

      <AppointmentForm services={services} defaultDate={date} />

      {dayList.map((d) => {
        const list = appts.filter((a) => pkParts(new Date(a.starts_at)).date === d);
        return (
          <section key={d} className="space-y-2">
            {view === "week" && <h2 className="text-sm font-semibold text-muted-foreground">{spokenDate(d)}</h2>}
            {list.length === 0 ? (
              <p className="rounded-lg border border-dashed bg-background p-4 text-center text-sm text-muted-foreground">
                No appointments{view === "day" ? " on this day" : ""}.
              </p>
            ) : (
              <ul className="space-y-2">
                {list.map((a) => (
                  <li key={a.id}>
                    <AppointmentRow appointment={a} services={services} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
