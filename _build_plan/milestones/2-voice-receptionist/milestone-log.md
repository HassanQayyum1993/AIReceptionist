## What's new in the app

- A "Test your receptionist" button (setup step 6 and in Settings): talk to your AI receptionist using your computer's microphone.
- The AI greets callers with your greeting, speaks Urdu, English or a mix, and answers from your business info (hours, whether you're open right now, services and prices, address, common questions, your extra instructions). It says honestly when it doesn't know and never invents answers.
- A Calls page listing every call (newest first) with outcome tag, filter by Answered / Hung up, and search by phone number. Each call opens to a summary, a chat-style transcript and a playable recording.
- Setup now has 6 steps; the last one is the test call.

## What was built

- `supabase/migrations/0002_calls.sql`: `calls` table (row-level security: owners can read their own calls; writes come from the webhook with the service-role key). **Already run on the project's Supabase.**
- `src/lib/vapi/prompt.ts` (system prompt builder, Pakistan-time open/closed), `src/lib/vapi/assistant.ts` (**all provider choices live in `PROVIDERS`**, plus the full per-call assistant config), `src/lib/vapi/report.ts` (turns Vapi's end-of-call report into a `calls` row), `src/lib/vapi/auth.ts` (webhook auth).
- `src/app/api/vapi/webhook/route.ts`: handles `assistant-request` (phone calls: finds the business by dialed number, returns a fresh assistant) and `end-of-call-report` (saves the call). Public path in `src/lib/supabase/proxy.ts`.
- `src/lib/supabase/admin.ts`: service-role client, server only.
- `src/app/actions/vapi.ts` + `src/components/test-call.tsx`: browser test call with `@vapi-ai/web`.
- `src/app/(dashboard)/calls/page.tsx`, `calls/[id]/page.tsx`, `src/components/outcome-badge.tsx`.
- Setup wizard step 6; `completeSetup()` action (setup is now completed by the "Finish setup" button on step 6, not step 5).

## Decisions not pre-specified in the PRD

- Assistants are not stored in Vapi; every call gets a fresh assistant built from current Settings (changes apply on the next call).
- Webhook auth: browser/web calls use a per-business signed URL (`?b=<id>&sig=<hmac>`, so the secret never reaches the browser); the Vapi phone number's server URL uses the shared secret (`?key=` or `X-Vapi-Secret`). Only the shared secret may request an assistant.
- Outcome is `answered` or `hung_up` (no caller speech). Stored as text so Milestones 3/4 can add `booked` / `message`.
- Language label is guessed from the script of the caller's words (Urdu script → urdu, Latin → english, both → mixed). Roman Urdu would show as english.
- Summary comes from Vapi's summary plan (English, 2–3 sentences).
- Admin assigns the AI number with SQL (`businesses.ai_phone_number`, E.164); no UI.

## Deviations and verification status

- **NOT YET TESTED WITH REAL CALLS.** No Vapi account/keys, no Vercel deployment and no Supabase secret key exist yet, so no live call has run.
- Tested: build and lint pass; prompt builder (open/closed at fixed Pakistan times); report parser on a sample payload; webhook returns 401 for missing/wrong/forged secrets, 400 for bad JSON, 200 for valid status pings; the `calls` table exists; Calls page empty state; setup step 6; the test button shows a clear message when the Vapi key is missing.
- **Unverified against real Vapi payloads:** the paths for dialed/caller numbers and assistant metadata in `report.ts`/`webhook`; whether `vapi.start()` accepts the inline assistant object; whether a transient assistant's `server.url` receives events; the accepted field names in `PROVIDERS` and `analysisPlan`. First live call: log the payload and adjust.
- **Urdu quality (biggest risk) is untested.** `PROVIDERS` is a starting guess (Deepgram nova-3 "multi", ElevenLabs multilingual voice, GPT-4o). First task once keys exist: compare Urdu-capable transcribers and voices on mixed Urdu-English phrases and lock the best.
- Setup step 5 → 6: existing owners already at step 5 move on to step 6.

## For the next milestone

- Booking/message tools plug into `buildAssistantConfig` (add `tools` and prompt rules; remove the "can't book yet" lines in `prompt.ts`).
- New call outcomes: write `booked`/`message` from the webhook; `OutcomeBadge` already has labels, add filter chips on the Calls page.
- Email sending (Resend) should hook into the webhook route.
- Env vars needed by the app are listed in `.env.example`.
