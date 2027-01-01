export const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export type Day = (typeof DAYS)[number];

export type DayHours = { closed: boolean; open: string; close: string };
export type OpeningHours = Record<Day, DayHours>;

export const BUSINESS_TYPES = [
  { value: "clinic", label: "Clinic / Hospital" },
  { value: "salon", label: "Salon / Spa" },
  { value: "office", label: "Office / Services" },
  { value: "school", label: "School / Academy" },
  { value: "other", label: "Other" },
] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number]["value"];

export function defaultHours(): OpeningHours {
  const hours = {} as OpeningHours;
  for (const d of DAYS) {
    hours[d] = { closed: d === "sunday", open: "09:00", close: "18:00" };
  }
  return hours;
}

export function normalizeHours(raw: unknown): OpeningHours {
  const base = defaultHours();
  if (!raw || typeof raw !== "object") return base;
  for (const d of DAYS) {
    const v = (raw as Record<string, Partial<DayHours>>)[d];
    if (v) base[d] = { ...base[d], ...v };
  }
  return base;
}

export type Business = {
  id: string;
  owner_id?: string;
  owner_name: string;
  name: string;
  business_type: BusinessType;
  address: string;
  city: string;
  main_phone: string;
  opening_hours: unknown;
  greeting: string;
  ai_instructions: string;
  alert_email: string;
  capacity: number;
  ai_phone_number?: string | null;
  receptionist_on?: boolean;
  /** Uplift AI stored assistant for this business (uplift branch). */
  uplift_assistant_id?: string | null;
  setup_step: number;
  setup_completed: boolean;
};

export type Service = {
  id?: string;
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
};

export type Faq = { id?: string; question: string; answer: string };

export const SETUP_STEPS = [
  "Business details",
  "Opening hours",
  "Services",
  "Common questions",
  "Greeting & instructions",
  "Test your receptionist",
] as const;

export function defaultGreeting(name: string) {
  return name
    ? `Assalam-o-Alaikum, welcome to ${name}. How can I help you today?`
    : "Assalam-o-Alaikum, how can I help you today?";
}
