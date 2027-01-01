## What's new in the app

- Home shows today's calls, bookings and new messages, a big receptionist on/off switch, the AI number with a Copy button, and the rest of today's appointments.
- When switched off, callers hear a short "we're unavailable, please call back later" message and the call ends.
- Setup step 6 shows the AI number, the browser test, a "call it now" prompt, the switch and the forwarding guide.
- A forwarding guide (setup and Settings) for all calls or only missed calls, with codes for Jazz, Zong, Telenor and Ufone and steps for PTCL.
- README steps to connect a Pakistani number over a SIP trunk to Vapi and deploy on Vercel.

## What was built

- `src/components/receptionist-switch.tsx`, `ai-number.tsx`, `forwarding-guide.tsx`; `setReceptionistOn` in `src/app/actions/dashboard.ts`.
- `buildUnavailableAssistant` in `src/lib/vapi/assistant.ts`; `assistant-request` returns it when `receptionist_on` is false.

## Decisions not pre-specified

- GSM forwarding codes: `**21*<number>#` (all), `**004*<number>#` (busy, no answer, unreachable), `##002#` (cancel). PTCL: owner asks PTCL (1218) to enable forwarding.
- The browser test call always works, even when the switch is off.
- Numbers are still assigned by SQL (no admin panel, as in the PRD).

## Not verified / still to do by the admin

- Forwarding codes should be checked on each network before giving them to customers (some prepaid plans need forwarding activated first).
- The Pakistani SIP number, Vercel deployment and live calls depend on accounts that don't exist yet.
