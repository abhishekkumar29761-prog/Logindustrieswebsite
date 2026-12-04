-- Optional supporting line under the product name, and per-product FAQs.
-- Run once in the Supabase SQL editor. Safe to run again.
alter table public.products add column if not exists tagline text;
alter table public.products add column if not exists faqs jsonb not null default '[]'::jsonb;
notify pgrst, 'reload schema';
