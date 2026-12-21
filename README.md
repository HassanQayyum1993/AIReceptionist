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
