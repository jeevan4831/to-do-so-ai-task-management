# Supabase Cloud Setup (Option C — Works Anywhere on Web & Android)

## 1. Run the Database Schema Migration

1. Create or open your project at [Supabase](https://supabase.com/).
2. Open **SQL Editor** → **New query**.
3. Paste and run the full contents of [001_smarttask_schema.sql](file:///d:/To-Do-So/supabase/migrations/001_smarttask_schema.sql).

This creates all 6 tables with Row Level Security (RLS) enabled:

1. `public.profiles`
2. `public.categories`
3. `public.tasks`
4. `public.subtasks`
5. `public.notifications`
6. `public.activity_logs`

## 2. Configure `.env` with Your Supabase Keys

In Supabase **Project Settings → API**, copy your **Project URL** and **anon public key** into `.env`:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY
```

## 3. Configure Authentication URLs

In Supabase **Authentication → URL Configuration**:
- Add `http://localhost:5173` (Web) and `http://localhost` (Capacitor Android APK) to **Redirect URLs**.
- Optional for instant mobile signup: under **Authentication → Providers → Email**, you can toggle **Confirm email** off during testing so new mobile signups log in immediately without waiting for an email link.

## 4. Deploy Gemini AI Edge Function (So AI Works on Mobile Without Your PC)

If you want the Gemini AI Assistant to work directly from your Android phone anywhere without keeping `server/index.ts` running on your PC:

```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase secrets set GEMINI_API_KEY=your-gemini-api-key GEMINI_MODEL=gemini-3.5-flash-lite
npx supabase functions deploy ai-assistant
```

SmartTask automatically routes Android AI requests to the `ai-assistant` Edge Function whenever Supabase is configured and `VITE_API_BASE_URL` is unset.

## 5. Sync & Build in Android Studio

After updating `.env`:

```bash
npm run android:sync
npm run android:open
```

Then click **Run (`▶`)** or **Build → Build APK(s)** in Android Studio.
