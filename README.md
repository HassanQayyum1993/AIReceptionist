# AI Receptionist

An AI receptionist for Pakistani businesses. Next.js + Supabase.

## Run it locally

1. Create a free project at https://supabase.com.
2. In the Supabase dashboard open **SQL Editor**, paste the contents of `supabase/migrations/0001_init.sql`, and run it.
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
