## What's new in the app

- On a call, the AI books appointments: it asks for the service and time, offers only free times, suggests the 2–3 nearest free times when a slot is taken, confirms the caller's name and number, and reads the booking back before confirming.
- Callers can ring back to move or cancel their appointment; the AI finds it by their phone number.
- An Appointments page with day and week views. Owners can add walk-ins, edit, cancel, and mark completed or no-show. Each appointment shows whether the AI or the owner made it, with a link to its call.
- Calls where something was booked show a "Booked" tag. New bookings appear on the dashboard without reloading.

## What was built

- `supabase/migrations/0003_appointments_messages.sql`: `appointments` (and `messages`, Milestone 4), RLS owner → business, realtime publication for `appointments`, `messages`, `calls`.
- `src/lib/time.ts`: Pakistan-time helpers (fixed UTC+5, no DST), phone-number matching (`phoneKey`, last 10 digits).
- `src/lib/booking.ts`: slot rules (today to 30 days ahead, at least 1 hour notice, fits before closing, capacity) and nearest-free-time search. Pure functions.
- `src/lib/vapi/tools.ts`: Vapi function tools (`check_availability`, `book_appointment`, `find_appointments`, `reschedule_appointment`, `cancel_appointment`, `take_message`) and their handlers.
- Webhook handles `tool-calls`; end-of-call sets outcome `booked` and links appointments to the saved call.
- Prompt: booking rules, caller number, a 15-day date list so "next Thursday" resolves to a date.
- `src/app/(dashboard)/appointments/page.tsx`, `src/components/appointments.tsx`, `src/app/actions/dashboard.ts`, `src/components/live-refresh.tsx`.

## Decisions not pre-specified

- Start times are on a 15-minute grid. Appointments are stored as `starts_at`/`ends_at` timestamps; `service_name` is copied because services are re-created on every Settings save (so `service_id` can become null).
- Owner-added appointments skip the availability rules (walk-ins can happen any time).
- Moving or cancelling keeps the same row; it's linked to the latest call that changed it.
- Tools are only attached when `APP_URL` is https (the webhook must be reachable).

## Not verified

- No live Vapi call has run: the `tool-calls` payload shape (`toolCallList`) and tool `server.url` on a transient assistant are from Vapi's docs, not a real call. Check the first call's logs.
- Two callers booking the very last slot at the same instant could both succeed (no database lock).
