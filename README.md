# DX Session Console

A minimal, production-ready full-stack quickstart demonstrating the modern web + cloud-native stack:

- **Next.js 16 (App Router)** + **TypeScript**
- **Tailwind CSS v4** + **shadcn/ui**
- **Supabase (Managed Postgres)**
- **Vercel (Zero-config Git-push deployment)**

## Architecture

```mermaid
flowchart LR
    Browser["Browser (shadcn/ui Client)"] -->|"GET / POST / PATCH / DELETE /api/sessions"| NextAPI["Next.js Route Handlers (Server)"]
    NextAPI -->|"SUPABASE_SERVICE_ROLE_KEY (Server-only)"| Supabase["Supabase Postgres"]
```

Why this boundary matters:
- Client components (`"use client"`) handle UI state, optimistic feedback, and user interactions.
- Server Route Handlers (`src/app/api/**/route.ts`) hold secrets (`SUPABASE_SERVICE_ROLE_KEY`, or in an RTC app, `AGORA_APP_CERTIFICATE`) so credentials never leak to the browser bundle.

## 3-Minute Quickstart

### 1. Create the Supabase Table
1. Create a free project at [supabase.com](https://supabase.com/).
2. Open **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql).
3. Go to **Project Settings → API** and copy your **Project URL** and **service_role** key.

### 2. Configure Environment Variables
```bash
cp .env.example .env.local
```
Fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` inside `.env.local`.

### 3. Run Locally
```bash
pnpm install
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` under **Environment Variables**.
4. Click **Deploy**. Every subsequent `git push` automatically builds and deploys.

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── health/route.ts          # Health & env configuration check
│   │   └── sessions/
│   │       ├── route.ts             # GET list / POST create
│   │       └── [id]/route.ts        # PATCH status / DELETE row
│   ├── layout.tsx                   # Root layout & Geist fonts
│   └── page.tsx                     # Server Component entry page
├── components/
│   ├── session-console.tsx          # Interactive client console + request inspector
│   └── ui/                          # shadcn/ui component source files
├── lib/
│   ├── supabase.ts                  # Server-only Supabase client helper
│   └── utils.ts                     # Tailwind class merge helper
└── types/
    └── session.ts                   # Shared TypeScript interfaces
```

## Troubleshooting

- **Status badge shows `Supabase Not Configured`**: Ensure `.env.local` exists in the project root with both `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then restart `pnpm dev`.
- **Database table error (`relation "public.sessions" does not exist`)**: Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
