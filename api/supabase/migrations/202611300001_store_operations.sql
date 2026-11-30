-- Store operations: admin order notes, cancellation tracking, and contact enquiries.
-- Run this once in the Supabase SQL editor. The API keeps working without it,
-- but admin notes, "cancelled by customer" and the enquiry inbox need these objects.

alter table public.orders add column if not exists admin_note text;
alter table public.orders add column if not exists cancel_reason text;
alter table public.orders add column if not exists cancelled_by text
  check (cancelled_by is null or cancelled_by in ('customer', 'admin'));

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text,
  phone text,
  message text not null check (char_length(message) between 10 and 2000),
  product_slug text,
  status text not null default 'new' check (status in ('new', 'handled')),
  created_at timestamptz not null default now()
);

create index if not exists enquiries_status_created_idx on public.enquiries(status, created_at desc);

alter table public.enquiries enable row level security;
grant all on public.enquiries to service_role;
