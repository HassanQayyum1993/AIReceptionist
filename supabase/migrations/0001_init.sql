-- Milestone 1: businesses, services, faqs. Owners only see their own rows.

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  owner_name text not null default '',
  name text not null default '',
  business_type text not null default 'other',
  address text not null default '',
  city text not null default '',
  main_phone text not null default '',
  opening_hours jsonb not null default '{}'::jsonb,
  greeting text not null default '',
  ai_instructions text not null default '',
  ai_phone_number text,
  alert_email text not null default '',
  capacity int not null default 1 check (capacity >= 1),
  receptionist_on boolean not null default false,
  timezone text not null default 'Asia/Karachi',
  setup_step int not null default 1,
  setup_completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  description text not null default '',
  price int not null default 0 check (price >= 0),
  duration_minutes int not null default 30 check (duration_minutes > 0),
  position int not null default 0
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  question text not null,
  answer text not null default '',
  position int not null default 0
);

alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.faqs enable row level security;

create policy "owner manages own business" on public.businesses
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owner manages own services" on public.services
  for all using (business_id in (select id from public.businesses where owner_id = auth.uid()))
  with check (business_id in (select id from public.businesses where owner_id = auth.uid()));

create policy "owner manages own faqs" on public.faqs
  for all using (business_id in (select id from public.businesses where owner_id = auth.uid()))
  with check (business_id in (select id from public.businesses where owner_id = auth.uid()));
