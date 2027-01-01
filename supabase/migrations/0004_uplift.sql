-- uplift branch: the receptionist runs on Uplift AI voice agents instead of Vapi.
-- Additive only, so the master (Vapi) branch keeps working on the same database.
-- Note: the existing vapi_call_id columns on calls, appointments and messages now hold
-- Uplift's call id (its session id). They keep their old name so both branches share one schema.

-- The Uplift stored assistant that answers for each business (one per business).
alter table public.businesses add column if not exists uplift_assistant_id text unique;

-- Which business an Uplift phone call belongs to. Written by the inbound webhook when a call
-- arrives, read by the tool and event webhooks. Only the service-role key touches it.
create table if not exists public.call_routes (
  call_id text primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  caller_number text not null default '',
  created_at timestamptz not null default now()
);

alter table public.call_routes enable row level security;
