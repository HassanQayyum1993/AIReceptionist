# AI Receptionist

An AI receptionist for Pakistani businesses. Next.js + Supabase.

## Run it locally

1. Create a free project at https://supabase.com.
2. In the Supabase dashboard open **SQL Editor** and run each file in `supabase/migrations/` in order (`0001` to `0004`).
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

## Voice calls on Uplift AI (this `uplift` branch)

This branch runs the receptionist on [Uplift AI](https://docs.upliftai.org/voice-agents/getting-started/overview) instead of Vapi. Uplift does the phone line (Pakistani numbers), speech to text and the Urdu voice; the AI model is a separate provider you choose (free Google Gemini by default).

How it fits together:

- Each business gets one **stored Uplift assistant**. The app creates it, updates it and publishes it every time the owner saves settings (and before every browser test call). Its id is saved in `businesses.uplift_assistant_id`.
- **Inbound webhook** (`/api/uplift/inbound`): when someone rings one of your Uplift numbers, Uplift asks the app which assistant should answer. The app finds the business by the dialed number and adds this call's notes: today's date and time, open or closed, and the caller's number. If the receptionist is switched off, the notes tell it to say the business is unavailable and hang up.
- **Tool webhook** (`/api/uplift/tools`): booking, changing, cancelling and message-taking, exactly as before.
- **Event webhook** (`/api/uplift/events`): when a call ends, the app fetches the transcript from Uplift and saves the call to the Calls page. Recordings are fetched fresh when you open a call, because Uplift's recording links expire after an hour.

### Setup

1. In Supabase **SQL Editor**, run the migrations in order, including `supabase/migrations/0004_uplift.sql` (it only adds things, so the `master` branch keeps working on the same database).
2. In Supabase **Project Settings → API Keys**, copy the **secret** key (server-only, never share it).
3. Create an account at https://upliftai.org and open the portal. Create a project **API key** (it starts with `sk_api_`).
4. Get a free **AI model key**. Default: Google Gemini from https://aistudio.google.com/apikey. Or use Groq (https://console.groq.com/keys) with `UPLIFT_LLM_PROVIDER=groq`.
5. Pick one long random **signing secret** (or press Generate in the Uplift portal) and use the **same** secret for all three webhooks below.
6. Deploy to Vercel first (Uplift only calls public https addresses), then in the Uplift portal → **Webhooks**:
   - Add a **tool endpoint** connection named "Receptionist tools" with URL `https://<your-vercel-address>/api/uplift/tools` and the signing secret. Copy its **connection id** into `UPLIFT_TOOLS_CONNECTION_ID`.
   - Add an **event webhook** with URL `https://<your-vercel-address>/api/uplift/events` and the same signing secret.
7. Add these to `.env.local` and to Vercel (**Project → Settings → Environment Variables**), then redeploy. See `.env.example`:

   ```
   SUPABASE_SERVICE_ROLE_KEY=...
   UPLIFT_API_KEY=sk_api_...
   UPLIFT_WEBHOOK_SECRET=<the signing secret>
   UPLIFT_TOOLS_CONNECTION_ID=<connection id from step 6>
   UPLIFT_LLM_API_KEY=<Gemini or Groq key>
   APP_URL=https://<your-vercel-address>
   ```

8. Open **Settings** in the app and press **Save** once on any section. That creates and publishes the business's Uplift assistant. You'll see it in the Uplift portal under Assistants.
9. Test from the browser: **Settings → Test your receptionist**. This joins a LiveKit room with your microphone (Uplift's web calls run on LiveKit), so no phone number is needed. Uplift's own test page works too: `https://upliftai.org/share/<assistant id>`, but only for assistants marked public, and the app keeps them private.

### Choosing the AI model, speech to text and voice

All of these are env vars, so you can compare Urdu quality without code changes. Defaults are in `src/lib/uplift/providers.ts`.

| Env var | Default | Other values Uplift lists |
| --- | --- | --- |
| `UPLIFT_LLM_PROVIDER` | `google` | `groq`, `openai`, `cerebras` |
| `UPLIFT_LLM_MODEL` | `gemini-2.5-flash` | `gemini-3.1-flash-lite`, `gemini-3.5-flash`; Groq `openai/gpt-oss-20b`, `openai/gpt-oss-120b` |
| `UPLIFT_STT_PROVIDER` | `upliftai` (model `large-v3`, Urdu) | `soniox` (Uplift's recommended Urdu STT), `groq`, `deepgram` |
| `UPLIFT_VOICE_ID` | `helpdesk-agent` | any Uplift voice id from the voice gallery in the portal |

After changing one, redeploy and press **Save** in Settings so the assistant is republished.

**Free tiers** (limits as last published by each provider; check the current numbers before relying on them):

- **Google Gemini (AI Studio free tier):** about 10 requests a minute and 250 a day for Gemini 2.5 Flash. Every reply in a call is one request, so a 3-minute call uses roughly 15 to 25. That's enough for about 10 test calls a day. On the free tier Google may use the conversations to improve its products, so switch to a paid key before real patients call. Limits: https://ai.google.dev/gemini-api/docs/rate-limits
- **Groq free tier:** about 30 requests a minute and 1,000 a day, but a low tokens-per-minute cap, which the long receptionist prompt uses up quickly. Limits: https://console.groq.com/docs/rate-limits

When the free limit runs out, the AI model stops answering mid-call. For real clinics, use a paid key (for example `UPLIFT_LLM_PROVIDER=openai`, `UPLIFT_LLM_MODEL=gpt-4o-mini`).

### How it speaks

The prompt (`src/lib/uplift/prompt.ts`) tells the AI to talk the way people in Lahore do, everyday Urdu with common English words, and to write Urdu in Urdu (Nastaliq) script, because Uplift's voice pronounces Nastaliq best. Phone numbers are said digit by digit in English, and prices, times and dates in English.

## Booking, messages and email alerts (Milestones 3–4)

1. In Supabase **SQL Editor**, run `supabase/migrations/0003_appointments_messages.sql`. It creates `appointments` and `messages` and turns on live updates for the dashboard.
2. Create a free account at https://resend.com, verify a domain you own (Resend → Domains), and create an API key.
3. Add to `.env.local` and Vercel:

   ```
   RESEND_API_KEY=...
   EMAIL_FROM=AI Receptionist <alerts@yourdomain.com>
   ```

Booking and message-taking only work when the app is online over https and `UPLIFT_TOOLS_CONNECTION_ID` is set, because Uplift sends the AI's tool calls to `/api/uplift/tools`. Without it, the receptionist still answers questions, but it will say it can't book or take messages.

Emails go to the **Alert email** in Settings, or to the owner's login email when that is empty. Without `RESEND_API_KEY`/`EMAIL_FROM`, emails are skipped and logged; calls still work.

## Going live with a Pakistani number (Uplift)

1. **Deploy to Vercel** and finish the Uplift setup above.
2. **Get a number in Uplift**: in the Uplift portal open **Phone numbers** and add a Pakistani number for your project (Uplift provides Pakistani numbers with its plans).
3. **Point the number at the app**: open the number's menu → **Edit**.
   - **Answered by**: pick the business's assistant (any assistant works; the app chooses the right one on every call).
   - **Inbound webhook**: **Add inbound webhook** with URL `https://<your-vercel-address>/api/uplift/inbound` and the same signing secret as the other webhooks. Save.
4. **Assign the number to the business** (admin only, in Supabase SQL Editor), in international format:

   ```sql
   update businesses set ai_phone_number = '+924235550100' where id = '<business id>';
   ```

5. The owner switches the receptionist **on** from Home (or setup step 6) and follows the forwarding guide in Settings. While it is **off**, callers hear a short "we're unavailable, please call back later" message.

Calls to a number that no business has are rejected. If the app doesn't answer the inbound webhook within 10 seconds, Uplift lets the number's "Answered by" assistant answer without today's date or the caller's number.
