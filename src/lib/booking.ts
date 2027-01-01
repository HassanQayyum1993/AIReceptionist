import { normalizeHours } from "@/lib/business";
import { addDays, fromMinutes, isHm, isYmd, pkDate, pkParts, toMinutes, weekday, type Hm, type Ymd } from "@/lib/time";

/** Fixed booking rules from the PRD. */
export const BOOKING_WINDOW_DAYS = 30;
export const MIN_NOTICE_MINUTES = 60;
/** Start times are offered on this grid (e.g. 9:00, 9:15, 9:30). */
export const SLOT_STEP_MINUTES = 15;

export type Busy = { starts_at: string; ends_at: string };
export type Slot = { date: Ymd; time: Hm };

export type SlotCheck =
  | { ok: true }
  | { ok: false; reason: "invalid" | "past_window" | "too_soon" | "closed_day" | "outside_hours" | "full" };

/** How many booked appointments overlap [start, end). */
export function overlapping(busy: Busy[], start: Date, end: Date) {
  const s = start.getTime();
  const e = end.getTime();
  return busy.filter((b) => Date.parse(b.starts_at) < e && Date.parse(b.ends_at) > s).length;
}

/** Whether a service of `duration` minutes can start at date/time. `busy` holds booked appointments (not cancelled). */
export function checkSlot(
  openingHours: unknown,
  capacity: number,
  busy: Busy[],
  slot: Slot,
  duration: number,
  now: Date,
): SlotCheck {
  if (!isYmd(slot.date) || !isHm(slot.time) || duration <= 0) return { ok: false, reason: "invalid" };
  const today = pkParts(now).date;
  if (slot.date < today || slot.date > addDays(today, BOOKING_WINDOW_DAYS)) return { ok: false, reason: "past_window" };

  const start = pkDate(slot.date, slot.time);
  if (start.getTime() < now.getTime() + MIN_NOTICE_MINUTES * 60_000) return { ok: false, reason: "too_soon" };

  const day = normalizeHours(openingHours)[weekday(slot.date)];
  if (!day || day.closed) return { ok: false, reason: "closed_day" };
  const startMin = toMinutes(slot.time);
  if (startMin < toMinutes(day.open) || startMin + duration > toMinutes(day.close)) {
    return { ok: false, reason: "outside_hours" };
  }

  const end = new Date(start.getTime() + duration * 60_000);
  if (overlapping(busy, start, end) >= Math.max(1, capacity)) return { ok: false, reason: "full" };
  return { ok: true };
}

/** All free start times on one date. */
export function freeSlotsOn(
  openingHours: unknown,
  capacity: number,
  busy: Busy[],
  date: Ymd,
  duration: number,
  now: Date,
): Slot[] {
  const day = normalizeHours(openingHours)[weekday(date)];
  if (!day || day.closed) return [];
  const out: Slot[] = [];
  for (let m = toMinutes(day.open); m + duration <= toMinutes(day.close); m += SLOT_STEP_MINUTES) {
    const slot = { date, time: fromMinutes(m) };
    if (checkSlot(openingHours, capacity, busy, slot, duration, now).ok) out.push(slot);
  }
  return out;
}

/**
 * The `count` free start times nearest to the requested moment, looking a few days either side.
 * Earlier and later times both count; ties go to the later time.
 */
export function nearestFreeSlots(
  openingHours: unknown,
  capacity: number,
  busy: Busy[],
  wanted: Slot,
  duration: number,
  now: Date,
  count = 3,
): Slot[] {
  if (!isYmd(wanted.date)) return [];
  const target = pkDate(wanted.date, isHm(wanted.time) ? wanted.time : "12:00").getTime();
  const candidates: Slot[] = [];
  for (let d = -3; d <= 7; d++) {
    candidates.push(...freeSlotsOn(openingHours, capacity, busy, addDays(wanted.date, d), duration, now));
  }
  return candidates
    .map((s) => ({ s, diff: pkDate(s.date, s.time).getTime() - target }))
    .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || b.diff - a.diff)
    .slice(0, count)
    .map((x) => x.s)
    .sort((a, b) => pkDate(a.date, a.time).getTime() - pkDate(b.date, b.time).getTime());
}

export const REASON_TEXT: Record<Exclude<SlotCheck, { ok: true }>["reason"], string> = {
  invalid: "That date or time could not be understood.",
  past_window: `Appointments can only be booked from today up to ${BOOKING_WINDOW_DAYS} days ahead.`,
  too_soon: "Appointments must be booked at least one hour in advance.",
  closed_day: "The business is closed on that day.",
  outside_hours: "That time is outside opening hours, or the service would not finish before closing.",
  full: "That time is already fully booked.",
};
