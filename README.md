# SmartTask — AI-Powered Task Management & Productivity App

SmartTask is a corporate-grade SaaS task management and personal productivity web application built with React, TypeScript, Tailwind CSS, Recharts, Supabase, and Google Gemini AI.

## Features

- **Corporate UI & Themes**: Responsive Linear/Notion-inspired workspace with Light, Dark, and System themes, collapsible sidebar, loading skeletons, empty states, and toast notifications.
- **Task Management Engine**: Complete CRUD for tasks and categories, priorities (`low`, `medium`, `high`, `urgent`), statuses (`todo`, `in_progress`, `completed`), descriptions, workspace notes, start dates, deadlines, tags, subtasks checklist, search, multi-criteria filtering, and sorting.
- **Executive Dashboard**: Real-time KPI cards, 7-day productivity chart, today's focus, upcoming deadlines, and recent activity logs.
- **Calendar & Scheduling**: Synchronized Daily, Weekly, and Monthly calendar views with overdue indicators, date details, and direct date scheduling.
- **Gemini AI Assistant**: Secure server-side Express proxy (`/api/ai/*`) for breaking down projects, generating tasks from natural language, recommending priorities/schedules, and analyzing productivity with review-before-save confirmation.
- **Notification System**: Overdue alerts, upcoming deadline reminders, daily productivity briefings, browser Web Notifications permission handling, and mark-as-read controls.
- **Analytics**: Interactive Recharts visualizations for daily productivity (7D/14D/30D), weekly & monthly completion, category distribution, priority breakdown, and completed vs. pending ratio.
- **Authentication & Database**: Dual-mode auth & storage supporting **Supabase Auth + PostgreSQL with RLS** (via `supabase/migrations/001_smarttask_schema.sql`) and a built-in **Express local disk-backed API & scrypt auth server** for immediate local development without external credentials.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts
- **Backend / BaaS:** Supabase (PostgreSQL, Auth, Row Level Security) & Express API (`server/`)
- **AI:** Google Gemini API (`@google/genai` on the backend only)

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

```env
# Optional for cloud Supabase mode (leave unset to use built-in local auth & DB)
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# Server-side ONLY (required for Gemini AI Assistant features)
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite

API_PORT=3001
```

> **Security Note:** Never prefix `GEMINI_API_KEY` with `VITE_`. It is read exclusively by `server/routes/ai.ts`.

### 3. Supabase Database Setup (Optional Cloud Mode)

Run [supabase/migrations/001_smarttask_schema.sql](supabase/migrations/001_smarttask_schema.sql) in your Supabase SQL Editor. See [supabase/README.md](supabase/README.md) for details.

### 4. Run in Development

```bash
npm run dev
```

Starts Vite (`http://localhost:5173`) and the Express API (`http://localhost:3001`).

### 5. Typecheck & Production Build

```bash
npm run typecheck
npm run build
```

### 6. Android Build (Capacitor)

SmartTask includes a native Android project in `android/` powered by Capacitor (`com.smarttask.app`).

- **Sync web build to Android:**
  ```bash
  npm run android:sync
  ```
- **Build Android Debug APK:**
  ```bash
  npm run android:build
  ```
- **Open in Android Studio:**
  ```bash
  npm run android:open
  ```

#### Connecting Android to Backend API
- **Cloud Supabase Mode:** Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` before running `npm run android:sync`.
- **Local Express API (Android Emulator):** Automatically targets `http://10.0.2.2:3001` when `VITE_API_BASE_URL` is unset (make sure `npm run dev:server` is running).
- **Physical Android Phone (Same Wi-Fi):** Set `VITE_API_BASE_URL=http://<YOUR_PC_LAN_IP>:3001` in `.env`, then run `npm run android:sync`.
