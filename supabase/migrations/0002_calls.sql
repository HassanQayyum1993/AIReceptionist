-- Milestone 2: calls made to the AI receptionist.
-- Owners can read their own calls. Rows are written by the Vapi webhook
-- using the service-role key (which bypasses row-level security).

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  vapi_call_id text not null unique,
  caller_number text not null default '',
  source text not null default 'phone' check (source in ('phone', 'web')),
  started_at timestamptz not null default now(),
  duration_seconds int not null default 0,
  language text not null default '',
  summary text not null default '',
  transcript jsonb not null default '[]'::jsonb,
  recording_url text,
  outcome text not null default 'answered',
  ended_reason text not null default '',
  created_at timestamptz not null default now()
);

create index calls_business_started_idx on public.calls (business_id, started_at desc);

alter table public.calls enable row level security;

create policy "owner reads own calls" on public.calls
  for select using (business_id in (select id from public.businesses where owner_id = auth.uid()));
