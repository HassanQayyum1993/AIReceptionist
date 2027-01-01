## What's new in the app

- When the AI can't answer, the caller asks for a person, or it's a complaint or urgent, the AI takes a message: name, confirmed number, reason in their own words, and an urgent flag. It tells them someone will call back.
- A Messages page: newest first, "New" and "Urgent" badges, mark as handled, link to the call. Calls get a "Message taken" tag.
- The owner gets an email for every new message (tap-to-call number, reason, urgent marker, link) and whenever the AI books, moves or cancels an appointment.

## What was built

- `messages` table in `0003_appointments_messages.sql` (owners read and update; webhook inserts).
- `src/lib/email.ts`: Resend over plain `fetch` (no new package), message and appointment email templates.
- `take_message` tool in `src/lib/vapi/tools.ts`; booking tools send emails.
- `src/app/(dashboard)/messages/page.tsx`, `src/components/message-actions.tsx`. Calls page has Booked / Message filters; call detail lists what happened on the call.

## Decisions not pre-specified

- Alert email falls back to the owner's login email when empty (Settings no longer requires it).
- Outcome when both happen on one call: booked wins over message.
- Emails are skipped (logged) when `RESEND_API_KEY` or `EMAIL_FROM` is missing.

## Not verified

- No email has been sent: needs a Resend key and a verified domain.
