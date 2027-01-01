# AI Receptionist

An AI receptionist for Pakistani businesses. Next.js + Supabase.

## Run it locally

1. Create a free project at https://supabase.com.
2. In the Supabase dashboard open **SQL Editor** and run each file in `supabase/migrations/` in order (`0001`, `0002`, `0003`).
3. Open **Authentication → Providers → Email** and turn **off** "Confirm email" (the MVP logs owners in right after sign-up).
4. Open **Authentication → URL Configuration** and add `http://localhost:3000/auth/callback` to the redirect URLs (needed for password-reset links).
5. Open **Project Settings → API** and copy the Project URL and the `anon` public key into `.env.local` (copy `.env.example` to start):

   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

6. Install and start:

   ```
   npm install
   npm run dev
   ```

   Then open http://localhost:3000 and sign up.

## Voice calls (Milestone 2)

1. In Supabase **SQL Editor**, run `supabase/migrations/0002_calls.sql`.
2. Create an account at https://dashboard.vapi.ai, add some credit, and copy the **Public Key** and **Private Key** (Vapi dashboard → API Keys).
3. In Supabase **Project Settings → API Keys**, copy the **secret** key (server-only, never share it).
4. Add these to `.env.local` (and later to Vercel). See `.env.example`:

   ```
   SUPABASE_SERVICE_ROLE_KEY=...
   NEXT_PUBLIC_VAPI_PUBLIC_KEY=...
   VAPI_PRIVATE_KEY=...
   VAPI_WEBHOOK_SECRET=<any long random string>
   APP_URL=https://<your-vercel-address>
   ```

5. Deploy to Vercel (push to GitHub, import the repo in Vercel, add the env vars above plus the two `NEXT_PUBLIC_SUPABASE_*` ones). Then in Supabase **Authentication → URL Configuration** add `https://<your-vercel-address>/auth/callback` to the redirect URLs.
6. Vapi receives call events at `https://<your-vercel-address>/api/vapi/webhook`. Browser test calls work without any phone number, because each call carries its own signed webhook address.
7. For real phone numbers (Milestone 5): in Vapi, set the phone number's **Server URL** to `https://<your-vercel-address>/api/vapi/webhook?key=<VAPI_WEBHOOK_SECRET>`, and set the same number (in international format, e.g. `+15555550100`) on the business: `update businesses set ai_phone_number = '+15555550100' where id = '<business id>';`

## Booking, messages and email alerts (Milestones 3–4)

1. In Supabase **SQL Editor**, run `supabase/migrations/0003_appointments_messages.sql`. It creates `appointments` and `messages` and turns on live updates for the dashboard.
2. Create a free account at https://resend.com, verify a domain you own (Resend → Domains), and create an API key.
3. Add to `.env.local` and Vercel:

   ```
   RESEND_API_KEY=...
   EMAIL_FROM=AI Receptionist <alerts@yourdomain.com>
   ```

Booking and message-taking only work when the app is online over https (`APP_URL=https://...`), because Vapi sends the AI's tool calls to `/api/vapi/webhook`. On `http://localhost` the test call still answers questions, but it will say it can't book or take messages.

Emails go to the **Alert email** in Settings, or to the owner's login email when that is empty. Without `RESEND_API_KEY`/`EMAIL_FROM`, emails are skipped and logged; calls still work.

## Going live with a Pakistani number (Milestone 5)

1. **Deploy to Vercel** (see step 5 above) and set `APP_URL` to the Vercel address.
2. **Get a Pakistani number** from a local VoIP provider that can deliver it as a **SIP trunk**. Ask them for: the SIP server address (IP or hostname), the number in international format (e.g. `+924235550100`), and, if they use it, a SIP username and password.
3. **Connect it to Vapi**: in the Vapi dashboard open **Phone Numbers → Import → SIP trunk** (bring your own), enter the provider's details and the number. Then set the number's **Server URL** to:

   ```
   https://<your-vercel-address>/api/vapi/webhook?key=<VAPI_WEBHOOK_SECRET>
   ```

   and leave the number without a fixed assistant, so every call asks the app for the business's current receptionist.
4. **Assign the number to the business** (admin only, in Supabase SQL Editor), using the exact international format Vapi shows:

   ```sql
   update businesses set ai_phone_number = '+924235550100' where id = '<business id>';
   ```

5. The owner switches the receptionist **on** from Home (or setup step 6) and follows the forwarding guide in Settings. While it is **off**, callers hear a short "we're unavailable, please call back later" message.

For demos before the Pakistani number is ready, a Vapi or Twilio test number works the same way (steps 3–4).
