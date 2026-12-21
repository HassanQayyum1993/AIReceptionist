## What's new in the app

- Owners can sign up, log in, log out and reset a forgotten password.
- A guided 5-step setup after sign-up: business details, opening hours, services, common questions (starter list pre-filled by business type), greeting and AI instructions. Progress is saved, so owners can resume.
- A dashboard with Home, Calls, Appointments, Messages and Settings. Sidebar on desktop, bottom tabs on phones. Everything except Settings shows "Coming soon".
- A Settings page to edit everything from setup, plus alert email and appointment capacity.

## What was built

- Next.js 16 (App Router, TypeScript), Tailwind, shadcn/ui, Supabase Auth + Postgres via `@supabase/ssr`, zod validation.
- `src/proxy.ts` (Next 16 renamed `middleware` to `proxy`) + `src/lib/supabase/{client,server,proxy}.ts`: refresh the session and redirect logged-out visitors to `/login`.
- `supabase/migrations/0001_init.sql`: `businesses`, `services`, `faqs`, with row-level security so each owner only sees their own rows.
- Auth: `src/app/auth/actions.ts` (login, signup, forgot/reset password, logout), `src/app/auth/callback/route.ts`, pages under `src/app/(auth)/`. Signup also creates the owner's `businesses` row.
- Dashboard: `src/app/(dashboard)/` (layout redirects to `/setup` until setup is complete), `src/components/nav.tsx`.
- Setup wizard: `src/app/setup/page.tsx`, `src/components/setup-wizard.tsx`. Settings: `src/components/settings-view.tsx`. Shared form sections: `src/components/sections.tsx`. Save actions: `src/app/actions/business.ts`. Starter FAQs: `src/lib/starter-faqs.ts`.
- `README.md` lists the Supabase setup steps. Tables for calls, appointments and messages are not created yet.

## Decisions not pre-specified in the PRD

- Hours default to 9:00–18:00, Sunday closed. Times are Pakistan time (`timezone` column defaults to `Asia/Karachi`; the form doesn't expose it).
- Services and FAQs are saved by replacing the whole list. FAQs missing a question or an answer are skipped on save (the starter questions arrive with empty answers).
- Setup step 5 completes setup and goes to Home. Step 6 ("test and switch on") is left for Milestone 5.
- Email confirmation on sign-up is off, as agreed.
- Turned off the starter's `cacheComponents` option in `next.config.ts` because every page here depends on the logged-in user.

## For the next milestone

- Business data loader: `getBusinessData()` in `src/lib/data.ts`. `businesses` already has `ai_phone_number` and `receptionist_on` columns, unused so far.
- Add new tables in new migration files with the same row-level-security pattern (owner → business).
- Use `proxy.ts`, not `middleware.ts`. Vapi webhooks will need to be excluded from the login redirect (add their path to `PUBLIC_PATHS` in `src/lib/supabase/proxy.ts`).
- Read `node_modules/next/dist/docs/` before using Next.js APIs: this version differs from older ones.

## Deviations and verification status

- `npm run build` and `npm run lint` pass. Login and signup pages render at phone width and logged-out visitors are redirected to `/login`.
- Verified against a real Supabase project (desktop browser): signup lands on `/setup`; setup steps 1–5 save and resume; the starter FAQ list is pre-filled for clinics; Settings shows the saved data and an edit (capacity) persists after reload; log out and log in work; a second account sees only its own (empty) business, services and FAQs when querying the database directly, so row-level security holds.
- Fix made during verification: the step 5 greeting now includes the business name (the sign-up default was generic).
- **Not verified:** password-reset email flow (email delivery isn't set up), and the setup/settings pages at phone width (the logged-in screens were only checked on desktop).
- The Supabase project uses the new publishable key (`sb_publishable_…`) in `NEXT_PUBLIC_SUPABASE_ANON_KEY`; it works the same as the old anon key. Two throwaway test accounts (`receptionist.test1@example.com`, `receptionist.test2@example.com`) exist in that project and can be deleted under Authentication → Users.
