/**
 * Pakistan time helpers. Pakistan (Asia/Karachi) is UTC+5 all year with no daylight saving,
 * so a fixed offset is exact and keeps date maths simple.
 */
export const PK_OFFSET = "+05:00";
const OFFSET_MS = 5 * 60 * 60 * 1000;

export type Ymd = string; // "2027-01-14"
export type Hm = string; // "16:30"

/** The moment for a Pakistan-time date and time. */
export function pkDate(date: Ymd, time: Hm): Date {
  return new Date(`${date}T${time}:00${PK_OFFSET}`);
}

/** Pakistan-time date (YYYY-MM-DD) and time (HH:MM) of a moment. */
export function pkParts(d: Date): { date: Ymd; time: Hm } {
  const iso = new Date(d.getTime() + OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export function addDays(date: Ymd, n: number): Ymd {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/** Lower-case weekday name of a date, matching the keys of opening hours. */
export function weekday(date: Ymd) {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
}

export function toMinutes(t: Hm) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(n: number): Hm {
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}

/** "4:30 pm" */
export function to12h(t: Hm) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "Thursday 14 January" */
export function spokenDate(date: Ymd) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function isYmd(s: unknown): s is Ymd {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function isHm(s: unknown): s is Hm {
  return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

/** Digits only, with Pakistani numbers reduced to their last 10 digits (3001234567) so 0300…, +92300… and 92300… match. */
export function phoneKey(raw: string) {
  const digits = (raw ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}
