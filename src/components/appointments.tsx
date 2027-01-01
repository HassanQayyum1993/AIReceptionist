"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Service } from "@/lib/business";
import { pkParts, to12h } from "@/lib/time";
import { saveAppointment, setAppointmentStatus } from "@/app/actions/dashboard";

export type Appointment = {
  id: string;
  service_id: string | null;
  service_name: string;
  customer_name: string;
  customer_phone: string;
  starts_at: string;
  ends_at: string;
  status: "booked" | "cancelled" | "completed" | "no_show";
  notes: string;
  source: "ai" | "owner";
  call_id: string | null;
};

const STATUS: Record<Appointment["status"], { label: string; cls: string }> = {
  booked: { label: "Booked", cls: "bg-blue-100 text-blue-800" },
  completed: { label: "Completed", cls: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "Cancelled", cls: "bg-zinc-200 text-zinc-700" },
  no_show: { label: "No-show", cls: "bg-red-100 text-red-800" },
};

type FormValues = { id?: string; service_id: string; customer_name: string; customer_phone: string; date: string; time: string; notes: string };

function Fields({
  services,
  initial,
  onDone,
  submitLabel,
}: {
  services: Service[];
  initial: FormValues;
  onDone: () => void;
  submitLabel: string;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const set = (k: keyof FormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV({ ...v, [k]: e.target.value });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        start(async () => {
          const res = await saveAppointment(v);
          if (res.error) return setError(res.error);
          router.refresh();
          onDone();
        });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`svc-${v.id ?? "new"}`}>Service</Label>
        <select
          id={`svc-${v.id ?? "new"}`}
          value={v.service_id}
          onChange={set("service_id")}
          required
          className="h-9 w-full rounded-md border bg-background px-3 text-sm"
        >
          <option value="">Choose a service</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.duration_minutes} min)</option>
          ))}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`name-${v.id ?? "new"}`}>Customer name</Label>
          <Input id={`name-${v.id ?? "new"}`} value={v.customer_name} onChange={set("customer_name")} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`phone-${v.id ?? "new"}`}>Phone</Label>
          <Input id={`phone-${v.id ?? "new"}`} type="tel" value={v.customer_phone} onChange={set("customer_phone")} placeholder="03xx xxxxxxx" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`date-${v.id ?? "new"}`}>Date</Label>
          <Input id={`date-${v.id ?? "new"}`} type="date" value={v.date} onChange={set("date")} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`time-${v.id ?? "new"}`}>Time</Label>
          <Input id={`time-${v.id ?? "new"}`} type="time" step={300} value={v.time} onChange={set("time")} required />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`notes-${v.id ?? "new"}`}>Notes</Label>
        <Textarea id={`notes-${v.id ?? "new"}`} rows={2} value={v.notes} onChange={set("notes")} />
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : submitLabel}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

export function AppointmentForm({ services, defaultDate }: { services: Service[]; defaultDate: string }) {
  const [open, setOpen] = useState(false);
  if (!services.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Add your services in <Link href="/settings" className="underline">Settings</Link> to start taking appointments.
      </p>
    );
  }
  if (!open) return <Button onClick={() => setOpen(true)}>+ Add appointment</Button>;
  return (
    <div className="rounded-lg border bg-background p-4">
      <p className="mb-3 font-medium">New appointment (walk-in or phone)</p>
      <Fields
        services={services}
        initial={{ service_id: services[0]?.id ?? "", customer_name: "", customer_phone: "", date: defaultDate, time: "10:00", notes: "" }}
        onDone={() => setOpen(false)}
        submitLabel="Add appointment"
      />
    </div>
  );
}

export function AppointmentRow({ appointment: a, services }: { appointment: Appointment; services: Service[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const startAt = pkParts(new Date(a.starts_at));
  const endAt = pkParts(new Date(a.ends_at));
  const status = (s: Appointment["status"]) =>
    start(async () => {
      setError(undefined);
      const res = await setAppointmentStatus({ id: a.id, status: s });
      if (res.error) setError(res.error);
      else router.refresh();
    });

  if (editing) {
    return (
      <div className="rounded-lg border bg-background p-4">
        <Fields
          services={services}
          initial={{
            id: a.id,
            service_id: a.service_id ?? "",
            customer_name: a.customer_name,
            customer_phone: a.customer_phone,
            date: startAt.date,
            time: startAt.time,
            notes: a.notes,
          }}
          onDone={() => setEditing(false)}
          submitLabel="Save changes"
        />
      </div>
    );
  }

  const tel = a.customer_phone.replace(/[^\d+]/g, "");
  return (
    <div className={`rounded-lg border bg-background p-4 ${a.status === "cancelled" ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">
            {to12h(startAt.time)} – {to12h(endAt.time)} · {a.service_name}
          </p>
          <p className="text-sm">
            {a.customer_name}
            {tel && (
              <>
                {" · "}
                <a href={`tel:${tel}`} className="underline">{a.customer_phone}</a>
              </>
            )}
          </p>
          {a.notes && <p className="mt-1 text-sm text-muted-foreground">{a.notes}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {a.source === "ai" ? "Booked by AI" : "Added by you"}
            {a.call_id && (
              <>
                {" · "}
                <Link href={`/calls/${a.call_id}`} className="underline">View call</Link>
              </>
            )}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[a.status].cls}`}>{STATUS[a.status].label}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {a.status === "booked" ? (
          <>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => status("completed")}>Completed</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => status("no_show")}>No-show</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setEditing(true)}>Edit</Button>
            <Button size="sm" variant="destructive" disabled={pending} onClick={() => status("cancelled")}>Cancel</Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => status("booked")}>Undo</Button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
