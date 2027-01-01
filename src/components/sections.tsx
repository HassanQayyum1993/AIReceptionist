"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  BUSINESS_TYPES,
  DAYS,
  defaultGreeting,
  normalizeHours,
  type Business,
  type BusinessType,
  type Faq,
  type OpeningHours,
  type Service,
} from "@/lib/business";
import { starterFaqs } from "@/lib/starter-faqs";
import {
  saveDetails,
  saveExtras,
  saveFaqs,
  saveGreeting,
  saveHours,
  saveServices,
  type SaveResult,
} from "@/app/actions/business";

type SectionProps = {
  submitLabel: string;
  nextStep?: number;
  onSaved: () => void;
};

function useSave(onSaved: () => void) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  function run(fn: () => Promise<SaveResult>) {
    setError(undefined);
    start(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      else onSaved();
    });
  }
  return { error, pending, run };
}

function Footer({ error, pending, label }: { error?: string; pending: boolean; label: string }) {
  return (
    <div className="space-y-2 pt-2">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );
}

export function DetailsSection({ business, submitLabel, nextStep, onSaved }: SectionProps & { business: Business }) {
  const [v, setV] = useState({
    name: business.name,
    business_type: business.business_type,
    address: business.address,
    city: business.city,
    main_phone: business.main_phone,
  });
  const { error, pending, run } = useSave(onSaved);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveDetails(v, nextStep));
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="name">Business name</Label>
        <Input id="name" value={v.name} onChange={set("name")} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="type">Type of business</Label>
        <select
          id="type"
          value={v.business_type}
          onChange={(e) => setV({ ...v, business_type: e.target.value as BusinessType })}
          className="h-9 w-full rounded-md border bg-background px-3 text-sm"
        >
          {BUSINESS_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="address">Address</Label>
        <Input id="address" value={v.address} onChange={set("address")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="city">City</Label>
          <Input id="city" value={v.city} onChange={set("city")} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Business phone</Label>
          <Input id="phone" type="tel" value={v.main_phone} onChange={set("main_phone")} required />
        </div>
      </div>
      <Footer error={error} pending={pending} label={submitLabel} />
    </form>
  );
}

export function HoursSection({ business, submitLabel, nextStep, onSaved }: SectionProps & { business: Business }) {
  const [hours, setHours] = useState<OpeningHours>(normalizeHours(business.opening_hours));
  const { error, pending, run } = useSave(onSaved);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveHours(hours, nextStep));
      }}
    >
      <p className="text-sm text-muted-foreground">All times are Pakistan time.</p>
      {DAYS.map((d) => (
        <div key={d} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
          <span className="w-24 text-sm font-medium capitalize">{d}</span>
          <div className="flex items-center gap-2">
            <Switch
              id={`open-${d}`}
              checked={!hours[d].closed}
              onCheckedChange={(open) => setHours({ ...hours, [d]: { ...hours[d], closed: !open } })}
              aria-label={`${d} open`}
            />
            <span className="w-12 text-sm text-muted-foreground">{hours[d].closed ? "Closed" : "Open"}</span>
          </div>
          {!hours[d].closed && (
            <div className="flex items-center gap-2">
              <Input
                type="time"
                aria-label={`${d} opening time`}
                value={hours[d].open}
                onChange={(e) => setHours({ ...hours, [d]: { ...hours[d], open: e.target.value } })}
                className="w-32"
              />
              <span className="text-sm">to</span>
              <Input
                type="time"
                aria-label={`${d} closing time`}
                value={hours[d].close}
                onChange={(e) => setHours({ ...hours, [d]: { ...hours[d], close: e.target.value } })}
                className="w-32"
              />
            </div>
          )}
        </div>
      ))}
      <Footer error={error} pending={pending} label={submitLabel} />
    </form>
  );
}

export function ServicesSection({ services, submitLabel, nextStep, onSaved }: SectionProps & { services: Service[] }) {
  const [rows, setRows] = useState<Service[]>(services);
  const { error, pending, run } = useSave(onSaved);
  const update = (i: number, patch: Partial<Service>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveServices(rows.map(({ name, description, price, duration_minutes }) => ({ name, description, price, duration_minutes })), nextStep));
      }}
    >
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No services yet. Add the services callers can ask about or book.</p>}
      {rows.map((r, i) => (
        <div key={i} className="space-y-3 rounded-md border p-3">
          <div className="space-y-1.5">
            <Label htmlFor={`sn-${i}`}>Service name</Label>
            <Input id={`sn-${i}`} value={r.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="e.g. Haircut" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`sd-${i}`}>Description</Label>
            <Input id={`sd-${i}`} value={r.description} onChange={(e) => update(i, { description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`sp-${i}`}>Price (Rs.)</Label>
              <Input id={`sp-${i}`} type="number" min={0} value={r.price} onChange={(e) => update(i, { price: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`sm-${i}`}>Duration (minutes)</Label>
              <Input id={`sm-${i}`} type="number" min={5} step={5} value={r.duration_minutes} onChange={(e) => update(i, { duration_minutes: Number(e.target.value) })} />
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Delete</Button>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => setRows([...rows, { name: "", description: "", price: 0, duration_minutes: 30 }])}>
        + Add service
      </Button>
      <Footer error={error} pending={pending} label={submitLabel} />
    </form>
  );
}

export function FaqsSection({
  faqs,
  businessType,
  prefill,
  submitLabel,
  nextStep,
  onSaved,
}: SectionProps & { faqs: Faq[]; businessType: BusinessType; prefill: boolean }) {
  const [rows, setRows] = useState<Faq[]>(faqs.length || !prefill ? faqs : starterFaqs(businessType));
  const { error, pending, run } = useSave(onSaved);
  const update = (i: number, patch: Partial<Faq>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveFaqs(rows.map(({ question, answer }) => ({ question, answer })), nextStep));
      }}
    >
      <p className="text-sm text-muted-foreground">
        The AI answers callers using these. Fill in the answers; questions left without an answer are skipped when you save.
      </p>
      {rows.map((r, i) => (
        <div key={i} className="space-y-3 rounded-md border p-3">
          <div className="space-y-1.5">
            <Label htmlFor={`fq-${i}`}>Question</Label>
            <Input id={`fq-${i}`} value={r.question} onChange={(e) => update(i, { question: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`fa-${i}`}>Answer</Label>
            <Textarea id={`fa-${i}`} value={r.answer} onChange={(e) => update(i, { answer: e.target.value })} rows={2} />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Delete</Button>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => setRows([...rows, { question: "", answer: "" }])}>
        + Add question
      </Button>
      <Footer error={error} pending={pending} label={submitLabel} />
    </form>
  );
}

export function GreetingSection({ business, submitLabel, nextStep, onSaved }: SectionProps & { business: Business }) {
  // If the greeting is still the generic one from sign-up, personalise it with the business name.
  const initialGreeting =
    business.greeting === defaultGreeting("") ? defaultGreeting(business.name) : business.greeting;
  const [v, setV] = useState({ greeting: initialGreeting, ai_instructions: business.ai_instructions });
  const { error, pending, run } = useSave(onSaved);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveGreeting(v, nextStep));
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="greeting">Greeting</Label>
        <Textarea id="greeting" rows={3} value={v.greeting} onChange={(e) => setV({ ...v, greeting: e.target.value })} />
        <p className="text-xs text-muted-foreground">What the AI says when it picks up.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="instructions">Extra instructions for the AI (optional)</Label>
        <Textarea
          id="instructions"
          rows={4}
          value={v.ai_instructions}
          onChange={(e) => setV({ ...v, ai_instructions: e.target.value })}
          placeholder="e.g. Always ask if it's their first visit."
        />
      </div>
      <Footer error={error} pending={pending} label={submitLabel} />
    </form>
  );
}

export function ExtrasSection({ business, onSaved }: { business: Business; onSaved: () => void }) {
  const [v, setV] = useState({ alert_email: business.alert_email, capacity: business.capacity });
  const { error, pending, run } = useSave(onSaved);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveExtras(v));
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="alert">Alert email</Label>
        <Input id="alert" type="email" value={v.alert_email} onChange={(e) => setV({ ...v, alert_email: e.target.value })} />
        <p className="text-xs text-muted-foreground">Where emails go when the AI takes a message or books, moves or cancels an appointment. Leave empty to use your login email.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="capacity">Appointments at the same time</Label>
        <Input id="capacity" type="number" min={1} max={100} value={v.capacity} onChange={(e) => setV({ ...v, capacity: Number(e.target.value) })} className="w-32" />
        <p className="text-xs text-muted-foreground">How many appointments can happen at once (e.g. number of chairs or doctors).</p>
      </div>
      <Footer error={error} pending={pending} label="Save" />
    </form>
  );
}
