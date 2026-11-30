-- Run this in Supabase Dashboard -> SQL Editor

create table if not exists public.sessions (
  id uuid default gen_random_uuid() primary key,
  channel_name text not null,
  note text,
  status text not null default 'ready' check (status in ('ready', 'live', 'ended')),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security so browser-side anon keys cannot mutate data directly.
-- Next.js server Route Handlers access this table securely using SUPABASE_SERVICE_ROLE_KEY.
alter table public.sessions enable row level security;
