-- Milestones 3-5: appointments and messages.
-- Owners manage their own appointments and read/update their own messages.
-- The Vapi webhook writes with the service-role key (bypasses row-level security).

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null default '',
  customer_name text not null default '',
  customer_phone text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'cancelled', 'completed', 'no_show')),
  notes text not null default '',
  source text not null default 'owner' check (source in ('ai', 'owner')),
  vapi_call_id text,
  call_id uuid references public.calls(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index appointments_business_starts_idx on public.appointments (business_id, starts_at);
create index appointments_vapi_call_idx on public.appointments (vapi_call_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  caller_name text not null default '',
  phone text not null default '',
  reason text not null default '',
  urgent boolean not null default false,
  status text not null default 'new' check (status in ('new', 'handled')),
  vapi_call_id text,
  call_id uuid references public.calls(id) on delete set null,
  created_at timestamptz not null default now()
);

create index messages_business_created_idx on public.messages (business_id, created_at desc);
create index messages_vapi_call_idx on public.messages (vapi_call_id);

alter table public.appointments enable row level security;
alter table public.messages enable row level security;

create policy "owner manages own appointments" on public.appointments
  for all using (business_id in (select id from public.businesses where owner_id = auth.uid()))
  with check (business_id in (select id from public.businesses where owner_id = auth.uid()));

create policy "owner reads own messages" on public.messages
  for select using (business_id in (select id from public.businesses where owner_id = auth.uid()));

create policy "owner updates own messages" on public.messages
  for update using (business_id in (select id from public.businesses where owner_id = auth.uid()))
  with check (business_id in (select id from public.businesses where owner_id = auth.uid()));

-- Live updates on the dashboard (row-level security still applies to what each owner receives).
alter publication supabase_realtime add table public.appointments, public.messages, public.calls;
